
// Name: Samuel Aklamanu
// Project: Braille Learning Web App
// File: audio.js


$(() =>
{
    $("#audioEnabled").on("change", function () {
        if (!$(this).is(":checked")) {
            StopAudio();
        }
    });
});

// Check whether audio is enabled
function IsAudioEnabled()
{
    // Find the audio checkbox using jQuery
    const audioCheckbox = $("#audioEnabled");

    // Audio is enabled by default if the checkbox doesn't exist.
    return audioCheckbox.length === 0 || audioCheckbox.is(":checked");
}


// Stop currently playing speech
function StopAudio() {
    if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
    }
}


// Speak text using the browser's Text-to-Speech feature
function SpeakText(text) {
    // Check whether audio is enabled
    if (!IsAudioEnabled())
        return;

    // Check whether the browser supports Text-to-Speech
    if (!("speechSynthesis" in window)) {
        console.error("Text-to-Speech is not supported by this browser.");
        return;
    }

    // Stop previous speech before speaking new text
    StopAudio();

    // Create a new speech object
    let speech = new SpeechSynthesisUtterance(text);

    speech.lang = "en-US";
    speech.rate = 0.9;
    speech.pitch = 1;
    speech.volume = 1;

    // Play the speech
    window.speechSynthesis.speak(speech);
}


// Audio messages for lesson events

function SpeakLessonInstructions(letter) {
    SpeakText(
        "Welcome to your Braille lesson. " +
        "Your target letter is " + letter + ". " +
        "Type this letter ten times using your Braille keyboard."
    );
}


function SpeakCorrect() {
    SpeakText("Correct! Well done!");
}


function SpeakIncorrect() {
    SpeakText("Incorrect. Try again!");
}


function SpeakLessonCompleted() {
    SpeakText(
        "Congratulations! You have successfully completed this lesson."
    );
}


function SpeakRetry(letter) {
    SpeakText(
        "Let's try this lesson again. Your target letter is " + letter + "."
    );
}
