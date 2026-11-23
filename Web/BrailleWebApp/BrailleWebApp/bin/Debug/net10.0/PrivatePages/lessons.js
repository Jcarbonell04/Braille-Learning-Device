
// Name: Samuel Aklamanu
// Project: Braille Learning Web App

// GLOBAL VARIABLES


// Use the current website address.
// Works both locally and when hosted.
const baseUrl = window.location.origin;

// Lesson information
let lessonId = null;
let targetLetter = "";
let targetSequence = "";

// Number of characters required to complete the lesson.
const requiredCharacters = 10;

// Progress tracking
let currentPosition = 0;
let correctAttempts = 0;
let incorrectAttempts = 0;
let totalAttempts = 0;

// ESP32 character tracking
let lastCharacterId = 0;
let pollingTimer = null;
let progressTimer = null;
let isPolling = false;

// Lesson timing
let startTime = null;
let endTime = null;



$(() => {

    console.log("Lesson page loaded.");

    // Retrieve lesson ID from URL.
    const urlParams = new URLSearchParams(window.location.search);

    lessonId = urlParams.get("lessonId");

    console.log("Selected Lesson:", lessonId);

    // Check whether a lesson was selected.
    if (!lessonId) {

        $("#lessonTitle").text("No lesson selected.");

        return;
    }

    // Load the selected lesson.
    LoadLesson();

    // Return to the lessons page.
    $("#backButton").on("click", function () {

        StopLessonTimers();

        window.location.href = "/PrivatePages/start.html";

    });

    // Logout.
    $("#logout").on("click", Logout);

});




// Retrieve lesson information from the backend.

function LoadLesson() {

    MakeAjaxCall(

        baseUrl + "/GetLesson/" + encodeURIComponent(lessonId),

        "GET",

        null,

        "json",

        function (lesson) {

            console.log("Full lesson response:", lesson);

            // Validate the lesson response.
            if (!lesson || !lesson.letter) {

                $("#lessonTitle").text("Invalid lesson information.");

                return;
            }

            // Store the target letter.
            targetLetter = String(lesson.letter)
                .trim()
                .toUpperCase();

            console.log("Target letter:", targetLetter);

            // Validate that the lesson contains one letter.
            if (targetLetter.length !== 1) {

                $("#lessonTitle").text("Invalid lesson letter.");

                return;
            }

            // Display lesson title.
            $("#lessonTitle").text(lesson.title || "Braille Lesson");

            // Generate the required character sequence.
            targetSequence = targetLetter.repeat(requiredCharacters);

            console.log("Target sequence:", targetSequence);

            // Display target characters.
            DisplaySequence();

            // Initialize progress information.
            UpdateProgress();

            // Initialize ESP32 character polling.
            InitializeCharacterPolling();

        },

        function (xhr) {

            console.error(
                "Unable to load lesson:",
                xhr.responseText
            );

            $("#lessonTitle").text("Unable to load lesson.");

        }

    );

}




// Display the letters the student needs to enter.

function DisplaySequence() {

    $("#targetSequence").empty();

    for (let i = 0; i < targetSequence.length; i++) {

        // Create a letter element safely.
        let letter = $("<span>")
            .addClass("sequence-letter")
            .attr("id", "letter" + i)
            .text(targetSequence[i]);

        $("#targetSequence").append(letter);

        $("#targetSequence").append(" ");

    }

    console.log("Displaying sequence:", targetSequence);

    HighlightNextLetter();

}




// Highlight the next character the student needs to enter.

function HighlightNextLetter() {

    // Remove previous highlighting.
    $(".sequence-letter")
        .removeClass("active-letter completed-letter");

    // Mark previously completed letters.
    for (let i = 0; i < currentPosition; i++) {

        $("#letter" + i).addClass("completed-letter");

    }

    // Highlight the next required letter.
    if (currentPosition < requiredCharacters) {

        $("#letter" + currentPosition)
            .addClass("active-letter");

    }

}




// Retrieve existing character IDs before starting polling.
// This prevents previously stored characters from being
// counted as new lesson attempts.

function InitializeCharacterPolling() {

    console.log("Initializing character polling.");

    MakeAjaxCall(

        baseUrl + "/api/esp32/characters?afterId=0",

        "GET",

        null,

        "json",

        InitializeCharacterSuccess,

        InitializeCharacterError

    );

}




// Called when existing characters are retrieved successfully.

function InitializeCharacterSuccess(characters) {

    if (!Array.isArray(characters)) {

        console.error("Invalid character response.");

        return;
    }

    // Find the latest existing character ID.
    characters.forEach(function (item) {

        let id = Number(item.id);

        if (Number.isFinite(id)) {

            lastCharacterId = Math.max(lastCharacterId, id);

        }

    });

    console.log(
        "Starting from character ID:",
        lastCharacterId
    );

    // Start retrieving new characters.
    StartCharacterPolling();

}


// Called when character initialization fails.

function InitializeCharacterError(xhr) {

    console.error(
        "Could not initialize character polling:",
        xhr.responseText
    );

}




// Periodically check the backend for new ESP32 characters.

function StartCharacterPolling() {

    // Prevent multiple polling intervals.
    if (pollingTimer !== null) {

        clearInterval(pollingTimer);

    }

    console.log("Starting character polling.");

    // Check immediately.
    GetNewCharacters();

    // Continue checking every 100 milliseconds.
    pollingTimer = setInterval(function () {

        GetNewCharacters();

    }, 100);

}




// Retrieve characters submitted by the ESP32.

function GetNewCharacters() {

    // Prevent overlapping requests.
    if (isPolling || currentPosition >= requiredCharacters) {

        return;
    }

    isPolling = true;

    MakeAjaxCall(

        baseUrl + "/api/esp32/characters?afterId=" + lastCharacterId,

        "GET",

        null,

        "json",

        CharactersSuccess,

        CharactersError,

        function () {

            // Allow another polling request.
            isPolling = false;

        }

    );

}




// Called when new ESP32 characters are retrieved.

function CharactersSuccess(characters) {

    if (!Array.isArray(characters)) {

        console.error("Invalid character response.");

        return;
    }

    // Process characters in ascending ID order.
    characters.slice().sort(function (a, b) {

        return Number(a.id) - Number(b.id);

    }).forEach(function (item) {

        let id = Number(item.id);

        // Ignore invalid character IDs.
        if (!Number.isFinite(id) || id <= lastCharacterId) {

            return;
        }

        // Update the latest processed ID.
        lastCharacterId = id;

        // Ignore missing character values.
        if (item.character === null || item.character === undefined) {

            console.warn("Character record has no character value.");

            return;
        }

        console.log("Received ESP32 character:", item.character);

        // Check the received character.
        CheckCharacter(item.character);

    });

}


// Called when retrieving new characters fails.

function CharactersError(xhr) {

    console.error(
        "Could not retrieve characters:",
        xhr.responseText
    );

}




// Compare the received character with the expected character.

function CheckCharacter(character) {

    // Stop processing after completing the lesson.
    if (currentPosition >= requiredCharacters) {

        return;
    }

    // Convert received character to uppercase.
    character = String(character).trim().toUpperCase();

    // Ignore empty input.
    if (character.length === 0) {

        return;
    }

    // Start the timer when the first character arrives.
    if (startTime === null) {

        startTime = Date.now();

        // Update progress information every second.
        progressTimer = setInterval(function () {

            UpdateProgress();

        }, 1000);

    }

    // Count total attempts.
    totalAttempts++;

    // Display received character.
    $("#receivedCharacter").text( "You entered: " + character);

    // Retrieve expected character.
    let expectedCharacter = targetSequence[currentPosition];

    console.log("Expected:", expectedCharacter);

    console.log("Received:", character);

    // Check whether the character is correct.
    if (character === expectedCharacter)
    {

        correctAttempts++;

        currentPosition++;

        $("#feedback")
            .text("Correct! Well done!")
            .css("color", "green");

        // Highlight the next required character.
        HighlightNextLetter();

    }
    else
    {

        incorrectAttempts++;

        $("#feedback")
            .text("Incorrect. Try again!")
            .css("color", "red");

    }

    // Update lesson statistics.
    UpdateProgress();

    // Check whether the lesson is complete.
    if (currentPosition >= requiredCharacters) {

        CompleteLesson();

    }

}




// Calculate elapsed lesson time in seconds.

function GetElapsedTime() {

    if (startTime === null) {

        return 0;
    }

    // Use endTime when the lesson is completed.
    let currentTime = endTime !== null
        ? endTime
        : Date.now();

    return Math.floor((currentTime - startTime) / 1000);

}




// Convert seconds into MM:SS format.

function FormatTime(seconds) {

    let minutes = Math.floor(seconds / 60);

    let remainingSeconds = seconds % 60;

    return String(minutes).padStart(2, "0") + ":" +
        String(remainingSeconds).padStart(2, "0");

}



// Calculate and display:
// - Correct attempts
// - Incorrect attempts
// - Accuracy
// - Words per minute
// - Elapsed time
// - Progress bar

function UpdateProgress() {

    let accuracy = 0;

    let wpm = 0;

    // Calculate accuracy.
    if (totalAttempts > 0) {

        accuracy = (correctAttempts / totalAttempts) * 100;

    }

    // Calculate elapsed time.
    let elapsedSeconds = GetElapsedTime();

    // Calculate words per minute.
    if (elapsedSeconds > 0) {

        wpm = (correctAttempts / 5) /
            (elapsedSeconds / 60);

    }

    // Display correct attempts.
    $("#correctCount").text(

        "Correct: " + correctAttempts +
        " / " + requiredCharacters

    );

    // Display incorrect attempts.
    $("#incorrectCount").text(

        "Incorrect: " + incorrectAttempts

    );

    // Display accuracy.
    $("#accuracy").text(

        Math.round(accuracy) + "%"

    );

    // Display WPM.
    $("#wpm").text(

        wpm.toFixed(1)

    );

    // Display elapsed time.
    $("#timer").text(

        FormatTime(elapsedSeconds)

    );

    // Update progress bar.
    $("#progressBar").val(currentPosition);

}



// Called when the student enters all required characters.

function CompleteLesson() {

    console.log("Completing lesson.");

    // Record completion time.
    endTime = Date.now();

    // Stop polling and progress timers.
    StopLessonTimers();

    // Update final statistics.
    UpdateProgress();


    const progressData =
    {
        lessonId: currentLessonId,
        startTime: new Date(startTime).toISOString(),
        endTime: new Date(endTime).toISOString(),
        durationSeconds: Math.floor((endTime - startTime) / 1000),
        totalCharacters: requiredCharacters,
        correctAttempts: correctAttempts,
        incorrectAttempts: incorrectAttempts,
        accuracy: parseFloat($("#accuracy").text()),
        wpm: parseFloat($("#wpm").text()),
        completed: true
    };



    MakeAjaxCall( baseUrl + "/api/progress/complete",
        "POST",
        JSON.stringify(progressData),
        "json",
        function (response) {
            console.log("Progress saved successfully.");
        },
        function (error) {
            console.error("Failed to save progress.", error);
        }
    );


    // Display completion message.
    $("#feedback")
        .text("Congratulations! You completed this lesson!")
        .css("color", "green");

    // Display completed sequence.
    $("#targetSequence").text(targetSequence);

    // Change back button text.
    $("#backButton").text("Return to Lessons");


    /*
    // Log final results.
    console.log("Lesson completed!");

    console.log("Correct attempts:", correctAttempts);

    console.log("Incorrect attempts:", incorrectAttempts);

    console.log("Accuracy:", $("#accuracy").text());

    console.log("WPM:", $("#wpm").text());

    console.log("Time:", $("#timer").text());
    */

}




// Stop all active timers.

function StopLessonTimers() {

    // Stop ESP32 polling.
    if (pollingTimer !== null) {

        clearInterval(pollingTimer);

        pollingTimer = null;

    }

    // Stop progress timer.
    if (progressTimer !== null) {

        clearInterval(progressTimer);

        progressTimer = null;

    }

}




// Log the user out of the application.

function Logout() {

    console.log("Logout button has been clicked.");

    MakeAjaxCall(

        baseUrl + "/logout",

        "POST",

        null,

        "json",

        function (response) {

            console.log("Logout successful:", response);

            // Redirect to login page.
            window.location.replace("/index.html");

        },

        function (xhr) {

            console.error(
                "Logout failed:",
                xhr.status
            );

            alert("Unable to log out. Please try again.");

        }

    );

}




// Centralized AJAX function used for backend communication.

function MakeAjaxCall(
    serverURL,

    reqMethod,

    clientData,

    serverResponseType,

    success,

    errorHandler,

    complete = null

) {

    console.log("Inside MakeAjaxCall function.");

    // Create AJAX options.
    let ajaxOptions = {

        url: serverURL,

        type: reqMethod,

        dataType: serverResponseType,

        success: success,

        error: errorHandler

    };

    // Only include request data when provided.
    if (clientData !== null && clientData !== undefined) {

        ajaxOptions.contentType =
            "application/json; charset=utf-8";

        ajaxOptions.data = JSON.stringify(clientData);

    }

    // Include optional completion callback.
    if (typeof complete === "function") {

        ajaxOptions.complete = complete;

    }

    // Execute AJAX request.
    $.ajax(ajaxOptions);

}
