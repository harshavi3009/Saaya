# Y8: save the band's distance readings to a CSV file while you walk (stairs, corridor).
# Close the Arduino Serial Monitor first (only one program can use the port).
#
#   cd band
#   .\log_csv.ps1 -Port COM5 -Out stairs.csv
#
# Find the COM number in Arduino IDE -> Tools -> Port. Press Ctrl+C to stop.
# If PowerShell refuses to run scripts:  powershell -ExecutionPolicy Bypass -File .\log_csv.ps1 -Port COM5

param(
  [string]$Port = "COM3",
  [string]$Out  = "band-log.csv"
)

$sp = New-Object System.IO.Ports.SerialPort $Port, 115200
$sp.NewLine = "`n"
$sp.ReadTimeout = 1000
$sp.Open()

$file = [System.IO.StreamWriter]::new((Join-Path (Get-Location) $Out))
$rows = 0
try {
  $sp.Write("l")   # 'l' switches CSV mode on
  while ($true) {
    try { $line = $sp.ReadLine().Trim() } catch [System.TimeoutException] { continue }
    if ($line -eq "[csv] logging off") { $sp.Write("l"); continue }   # it was already on: switch it back on
    if ($line -like "ms,raw_cm*" -and $rows -gt 0) { continue }        # header only once
    if ($line -like "ms,raw_cm*" -or $line -match '^\d+,') {
      $file.WriteLine($line)
      $rows++
      if ($rows % 50 -eq 0) { Write-Host "$rows rows  last: $line" }
    }
  }
}
finally {
  $sp.Write("l")   # back to normal messages
  $sp.Close()
  $file.Close()
  Write-Host "Saved $rows rows to $Out"
}
