# SMOKE TEST - checks the running speech service end to end, with the Windows computer voice
# (an adult robot voice: this only shows that the pieces work, NOT how well children are understood).
#
# Start the service first (.venv\Scripts\python.exe server.py), then in another window:
#   powershell -ExecutionPolicy Bypass -File smoke_test.ps1
#
# Each test says a sentence into a temporary WAV, sends it with the sentence the app would show,
# and prints the labels. The temporary files are deleted at the end.

Add-Type -AssemblyName System.Speech
Add-Type -AssemblyName System.Net.Http

$url = "http://127.0.0.1:5005/check"
$tests = @(
  @{ say = "The cat sat on the mat.";  show = @("The","cat","sat","on","the","mat.") },  # all correct
  @{ say = "The cat on the mat.";      show = @("The","cat","sat","on","the","mat.") },  # "sat" skipped
  @{ say = "I see a red bed.";         show = @("I","see","a","red","bird.") }           # "bird" wrong
)

$client = New-Object System.Net.Http.HttpClient
$client.Timeout = [TimeSpan]::FromSeconds(120)
foreach ($test in $tests) {
  $file = [System.IO.Path]::GetTempFileName() + ".wav"
  $voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $voice.Rate = -2
  $voice.SetOutputToWaveFile($file)
  $voice.Speak($test.say)
  $voice.Dispose()

  $form = New-Object System.Net.Http.MultipartFormDataContent
  $audio = New-Object System.Net.Http.ByteArrayContent(,[System.IO.File]::ReadAllBytes($file))
  $form.Add($audio, "audio", "test.wav")
  $form.Add((New-Object System.Net.Http.StringContent((ConvertTo-Json -Compress $test.show))), "words")
  $answer = $client.PostAsync($url, $form).Result.Content.ReadAsStringAsync().Result
  Remove-Item $file

  Write-Output ("SAID:   " + $test.say)
  Write-Output ("RESULT: " + $answer)
  Write-Output ""
}
