"""The escalation ladder loop (R6). Step length = ESC_STEP_SECONDS, check interval = LOOP_SECONDS."""
import asyncio
import traceback
from datetime import datetime

from sqlmodel import Session, select

from ..db import all_group_ids, current_group, engine, esc_step_seconds, loop_seconds, use_group
from ..models import Handover, Shift, Task, to_dict
from . import band, handover as handover_svc, roster, tasks as tasks_svc
from .alerts import send_alert
from .live import broadcast, log_event, now_iso


def _hhmm(t: Task) -> str:
    return t.due_at[11:16]


def _do_step(session: Session, task: Task, step: int) -> None:
    title = task.title
    if step <= 1:
        log_event("task.reminded", "system", task_id=task.id, data={"step": step})
        band.queue_pattern("remind", medicine=task.kind == "medicine")
        send_alert(step, f"Time for {title}", f"{title} is due ({_hhmm(task)}).", [task.assignee_id or "ma"], task.id)
        return
    duty = roster.on_duty_id(session)
    roles = roster.people_by_role(session)
    if step == 2:
        to = [duty] if duty else roster.everyone_but_elder(session)[:1]
        body = f"Ma hasn't done {title} ({_hhmm(task)}). Please check on her."
    elif step == 3:
        order = [p for p in roles["admin"] + roles["member"] if p != duty]
        to = order[:1] or ([duty] if duty else [])
        body = f"Ma still hasn't done {title} ({_hhmm(task)}) and the person on duty hasn't responded."
    else:
        to = roster.everyone_but_elder(session)
        body = f"URGENT: {title} ({_hhmm(task)}) is still not done. Everyone please check."
    log_event("task.escalated", "system", task_id=task.id, data={"step": step, "to": to})
    send_alert(step, f"Ma missed {title}", body, to, task.id)


def tick_tasks(session: Session) -> None:
    step_s = esc_step_seconds()
    now = datetime.now()
    rows = session.exec(select(Task).where(Task.status.in_(["pending", "reminding"]),
                                           Task.due_at <= now_iso())).all()
    for task in rows:
        elapsed = (now - datetime.fromisoformat(task.due_at)).total_seconds()
        if elapsed > step_s * 6 and task.status == "pending":
            # long overdue and never started (e.g. server was off): mark missed quietly
            task.status = "missed"
            session.add(task); session.commit(); session.refresh(task)
            log_event("task.missed", "system", task_id=task.id)
            broadcast({"kind": "task", "task": to_dict(task)})
            continue
        if task.status == "pending":
            task.status, task.esc_step = "reminding", 0
            session.add(task); session.commit(); session.refresh(task)
            broadcast({"kind": "task", "task": to_dict(task)})
            _do_step(session, task, 0)
            continue
        step = min(4, int(elapsed // step_s))
        if step > task.esc_step:
            for s in range(task.esc_step + 1, step + 1):
                _do_step(session, task, s)
            task.esc_step = step
            session.add(task); session.commit(); session.refresh(task)
            broadcast({"kind": "task", "task": to_dict(task)})
        if elapsed >= step_s * 5:
            task.status = "missed"
            session.add(task); session.commit(); session.refresh(task)
            log_event("task.missed", "system", task_id=task.id)
            broadcast({"kind": "task", "task": to_dict(task)})


def tick_handovers(session: Session) -> None:
    step_s = esc_step_seconds()
    now = datetime.now()
    # 1) shifts that just ended -> handover (only recent ones, so old seed shifts are ignored)
    ended = session.exec(select(Shift).where(Shift.end <= now_iso())).all()
    for shift in ended:
        if (now - datetime.fromisoformat(shift.end)).total_seconds() > max(600, step_s * 10):
            continue
        if session.exec(select(Handover).where(Handover.shift_id == shift.id)).first():
            continue
        handover_svc.create_for_shift(session, shift)
    # 2) reminders / overdue for handovers nobody confirmed
    for h in session.exec(select(Handover).where(Handover.status == "waiting")).all():
        age = (now - datetime.fromisoformat(h.created_at)).total_seconds() / step_s
        if age >= 4:
            handover_svc.mark_overdue(session, h)
        elif age >= 2 and (current_group.get(), h.id) not in handover_svc.reminded:
            handover_svc.remind(h)


async def run_loop() -> None:
    while True:
        try:
            groups = all_group_ids()
        except Exception:
            traceback.print_exc()
            groups = []
        for gid in groups:   # every care group, each with its own database
            try:
                with use_group(gid), Session(engine) as session:
                    tasks_svc.create_repeats(session)
                    tick_tasks(session)
                    tick_handovers(session)
            except asyncio.CancelledError:
                raise
            except Exception:
                traceback.print_exc()
        await asyncio.sleep(loop_seconds())
