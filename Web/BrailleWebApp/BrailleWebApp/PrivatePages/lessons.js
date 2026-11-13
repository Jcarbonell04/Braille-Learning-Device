
let baseUrl = "http://localhost:5275";
//let baseUrl = "http://localhost:5080";
let lessonId;
let targetLetter = "";

let correctAttempts = 0;
let incorrectAttempts = 0;

const requiredCorrectAttempts = 10;

let lastCharacterId = 0;
let pollingTimer = null;
let isPolling = false;

$(() => {

    console.log("Lesson page loaded.");

    const urlParams = new URLSearchParams(window.location.search);

    // IMPORTANT: Assign to the global variable.
    lessonId = urlParams.get('lessonId');

    console.log("Selected Lesson:", lessonId);

    if (!lessonId) {
        $("#lessonTitle").text("No lesson selected.");
        return;
    }

    // Load selected lesson.
    LoadLesson();

    // Return to lessons page.
    $("#backButton").on("click", function () {

        if (pollingTimer !== null) {
            clearInterval(pollingTimer);
        }

        window.location.href = "/PrivatePages/start.html";
    });

});


// Load lesson information from backend.
function LoadLesson() {

    $.ajax({

        url: baseUrl + "/GetLesson/" + lessonId,
        type: "GET",
        dataType: "json",

        success: function (lesson) {

            console.log("Full lesson response:", lesson);
            console.log("Lesson properties:", Object.keys(lesson));

            targetLetter = String(lesson.letter).toUpperCase();

            $("#lessonTitle").text(lesson.title);
            $("#targetLetter").text(targetLetter);

            StartCharacterPolling();

        },

        error: function (xhr) {

            console.log("Unable to load lesson:", xhr.responseText);

            $("#lessonTitle").text("Unable to load lesson.");
        }
    });
}


// Start polling for new ESP32 characters.
function StartCharacterPolling() {

    if (pollingTimer !== null) {
        clearInterval(pollingTimer);
    }

    pollingTimer = setInterval(function () {

        GetNewCharacters();

    }, 500);

    console.log("Character polling started.");
}


// Check character received from ESP32.
function CheckCharacter(character) {

    if (!targetLetter || correctAttempts >= requiredCorrectAttempts) {
        return;
    }

    character = String(character).trim().toUpperCase();

    $("#receivedCharacter").text("You entered: " + character);

    if (character === targetLetter) {

        correctAttempts++;

        $("#feedback")
            .text("Correct! Well done!")
            .css("color", "green");

    }
    else {

        incorrectAttempts++;

        $("#feedback")
            .text("Incorrect. Try again!")
            .css("color", "red");

    }

    UpdateProgress();

    if (correctAttempts >= requiredCorrectAttempts) {

        CompleteLesson();

    }
}


// Update lesson progress on screen.
function UpdateProgress() {

    $("#correctCount").text(
        "Correct: " + correctAttempts + " / " + requiredCorrectAttempts
    );

    $("#incorrectCount").text(
        "Incorrect: " + incorrectAttempts
    );

    $("#progressBar").val(correctAttempts);
}


// Complete lesson.
function CompleteLesson() {

    $("#feedback")
        .text("Congratulations! You completed this lesson!")
        .css("color", "green");

    $("#targetLetter").text("✓");

    $("#backButton").text("Return to Lessons");

    // Stop polling after lesson completion.
    if (pollingTimer !== null) {
        clearInterval(pollingTimer);
        pollingTimer = null;
    }

    console.log("Lesson completed!");

    // Save results to UserProgress later.
}


// Retrieve new characters from ESP32 backend.
function GetNewCharacters() {

    if (isPolling || correctAttempts >= requiredCorrectAttempts) {
        return;
    }

    isPolling = true;

    $.ajax({

        url: baseUrl + "/api/esp32/characters?afterId=" + lastCharacterId,

        type: "GET",
        dataType: "json",

        success: function (characters) {

            characters.forEach(function (item) {

                // Update the last retrieved character ID.
                lastCharacterId = Math.max(lastCharacterId, item.id);

                // Check received character.
                CheckCharacter(item.character);

            });

        },

        error: function (xhr) {

            console.error(
                "Could not retrieve characters:",
                xhr.responseText
            );

        },

        complete: function () {

            isPolling = false;

        }

    });
}
