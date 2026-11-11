
let baseUrl = "https://localhost:7088";
let lessonId;
let targetLetter = "";
let correctAttempts = 0;
let incorrectAttempts = 0;
const requiredCorrectAttempts = 10;
let lastCharacterId = 0;
let pollingTimer = null;
let isPolling = false;

$(() =>
{
    console.log("on lesson page load");
    const urlParams = new URLSearchParams(window.location.search);

    let lessonId = urlParams.get('lessonId');

    console.log("Selected Lesson:", lessonId);

    if (!lessonId) {
        $("#lessonTitle").text("No lesson selected.");
        return;
    }

    // Load the selected lesson.
    LoadLesson();

    // Return to the lessons page.
    $("#backButton").on("click", function () {
        window.location.href = "/PrivatePages/start.html";
    });

});


function LoadLesson() {

    $.ajax({
        url: baseUrl + "/GetLesson/" + lessonId,
        type: "GET",
        dataType: "json",

        success: function (lesson) {

            // Adjust these property names if your model uses different names.
            targetLetter = String(lesson.letter).toUpperCase();

            $("#lessonTitle").text(lesson.title);
            $("#targetLetter").text(targetLetter);

            StartCharacterPolling();

        },

        error: function (xhr) {
            console.log(xhr.responseText);
            $("#lessonTitle").text("Unable to load lesson.");
        }
    });
}


// Call this whenever a character arrives from the ESP32.
function CheckCharacter(character) {

    if (!targetLetter || correctAttempts >= requiredCorrectAttempts) {
        return;
    }

    character = String(character).trim().toUpperCase();

    $("#receivedCharacter").text("You entered: " + character);

    if (character === targetLetter)
    {

        correctAttempts++;

        $("#feedback")
            .text("Correct! Well done!")
            .css("color", "green");

    }
    else
    {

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

function UpdateProgress()
{

    $("#correctCount").text(
        "Correct: " + correctAttempts + " / " + requiredCorrectAttempts
    );

    $("#incorrectCount").text(
        "Incorrect: " + incorrectAttempts
    );

    $("#progressBar").val(correctAttempts);
}

function CompleteLesson()
{

    $("#feedback")
        .text("Congratulations! You completed this lesson!")
        .css("color", "green");

    $("#targetLetter").text("✓");

    $("#backButton").text("Return to Lessons");

    // We will save the results to UserProgress next.
}

function GetNewCharacters()
{

    // Prevent overlapping requests.
    if (isPolling) {
        return;
    }

    isPolling = true;

    $.ajax({
        url: baseUrl + "/api/esp32/characters?afterId=" + lastCharacterId,
        type: "GET",
        dataType: "json",

        success: function (characters) {

            characters.forEach(function (item) {

                lastCharacterId = item.id;

                // Send the character to the lesson checker.
                CheckCharacter(item.character);

            });

        },

        error: function (xhr) {
            console.error("Could not retrieve characters:", xhr);
        },

        complete: function () {
            isPolling = false;
        }
    });
}