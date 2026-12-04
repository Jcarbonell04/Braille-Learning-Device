
// Name: Samuel Aklamanu
// Project: Braille Learning Web App


// GLOBAL VARIABLES


// Use the current website address.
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


// Prevent duplicate completion.
let isLessonCompleted = false;



$(() =>
{

    console.log("Lesson page loaded.");

    // Retrieve lesson ID from URL.
    const urlParams = new URLSearchParams(window.location.search);

    lessonId = urlParams.get("lessonId");

    console.log("Selected Lesson:", lessonId);


    // Check whether a lesson was selected.
    if (!lessonId || !Number.isInteger(Number(lessonId)) || Number(lessonId) <= 0)
    {

        $("#lessonTitle").text("No valid lesson selected.");

        return;
    }


    // Hide completion section initially.
    $("#lessonCompletion").prop("hidden", true);


    // Hide navigation buttons initially.
    $("#previousLesson").hide();
    $("#nextLesson").hide();


    // Load the selected lesson.
    LoadLesson();


    // Return to the lessons page.
    $("#backButton").on("click", function ()
    {
        StopLessonTimers();
        window.location.href = "/PrivatePages/start.html";

    });


    // Retry the current lesson.
    $("#retryLesson").on("click", RetryLesson);


    // Logout.
    $("#logout").on("click", Logout);


    // Previous lesson.
    $("#previousLesson").on("click", PreviousLesson);


    // Next lesson.
    $("#nextLesson").on("click", NextLesson);

});



// LOAD LESSON

function LoadLesson()
{

    // Reset lesson progress.
    currentPosition = 0;
    correctAttempts = 0;
    incorrectAttempts = 0;
    totalAttempts = 0;

    startTime = null;
    endTime = null;

    isLessonCompleted = false;


    // Stop existing timers.
    StopLessonTimers();


    // Reset feedback.
    $("#feedback").text("Waiting for your first attempt...").css("color", "");

    $("#receivedCharacter").text("");


    // Reset timer display.
    $("#timer").text("00:00");


    // Reset lesson statistics.
    $("#accuracy").text("0%");
    $("#wpm").text("0.0");


    // Reset progress bar.
    $("#progressBar").val(0);


    // Hide completion section.
    $("#lessonCompletion").prop("hidden", true);


    // Restore back button text.
    $("#backButton").text("Back to Lessons");


    MakeAjaxCall( baseUrl + "/GetLesson/" + encodeURIComponent(lessonId), "GET", null, "json",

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
            // if (targetLetter.length !== 1) {

            //     $("#lessonTitle").text("Invalid lesson letter.");

            //     return;
            // }

            // Highlight the correct keyboard buttons.
            drawBrailleCharacter(targetLetter);

            // Display lesson title.
            $("#lessonTitle").text(lesson.title || "Braille Lesson");


            // Speak the lesson instructions.
            SpeakLessonInstructions(targetLetter);

            // Generate the required character sequence.
            targetSequence = targetLetter.repeat(requiredCharacters);


            console.log("Target sequence:", targetSequence);


            // Set progress bar maximum.
            $("#progressBar").attr("max", requiredCharacters);


            // Display target characters.
            DisplaySequence();


            // Initialize progress information.
            UpdateProgress();


            // Update Previous and Next button visibility.
            UpdateLessonNavigationFromServer();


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



// PREVIOUS LESSON

function PreviousLesson()
{

    console.log("Previous lesson button has been pressed.");


    MakeAjaxCall(

        baseUrl + "/GetLessons",

        "GET",

        null,

        "json",

        function (lessons)
        {

            // Validate lessons response.
            if (!Array.isArray(lessons))
            {

                console.error("Invalid lessons response.");

                return;
            }


            // Find the current lesson.
            let currentIndex = lessons.findIndex(function (lesson)
            {

                return Number(lesson.lessonId) === Number(lessonId);

            });


            // Check whether the current lesson exists.
            if (currentIndex === -1)
            {

                console.error("Current lesson not found.");

                return;
            }


            // Check whether a previous lesson exists.
            if (currentIndex === 0)
            {

                return;
            }


            // Get the previous lesson ID.
            lessonId = lessons[currentIndex - 1].lessonId;


            console.log("Loading previous lesson:", lessonId);


            // Load the previous lesson.
            LoadLesson();

        },


        function (xhr)
        {

            console.error("Unable to retrieve lessons:",xhr.responseText);

        }

    );

}



// NEXT LESSON

function NextLesson()
{

    console.log("Next lesson button has been pressed.");


    MakeAjaxCall(

        baseUrl + "/GetLessons",

        "GET",

        null,

        "json",

        function (lessons) {

            // Validate lessons response.
            if (!Array.isArray(lessons)) {

                console.error("Invalid lessons response.");

                return;
            }


            // Find the current lesson.
            let currentIndex = lessons.findIndex(function (lesson) {

                return Number(lesson.lessonId) === Number(lessonId);

            });


            // Check whether the current lesson exists.
            if (currentIndex === -1) {

                console.error("Current lesson not found.");

                return;
            }


            // Check whether another lesson exists.
            if (currentIndex >= lessons.length - 1) {

                return;
            }


            // Get the next lesson ID.
            lessonId = lessons[currentIndex + 1].lessonId;


            console.log("Loading next lesson:", lessonId);


            // Load the next lesson.
            LoadLesson();

        },


        function (xhr) {

            console.error(
                "Unable to retrieve lessons:",
                xhr.responseText
            );

        }

    );

}



// UPDATE LESSON NAVIGATION

function UpdateLessonNavigation(lessons, currentIndex) {

    // Hide Previous on the first lesson.
    if (currentIndex === 0) 

        $("#previousLesson").hide();
    else 

        $("#previousLesson").show();

    


    // Hide Next on the last lesson.
    if (currentIndex === lessons.length - 1)
    

        $("#nextLesson").hide();

    
    else 

        $("#nextLesson").show();

    

}



// UPDATE LESSON NAVIGATION FROM SERVER

function UpdateLessonNavigationFromServer() {

    MakeAjaxCall(

        baseUrl + "/GetLessons",

        "GET",

        null,

        "json",

        function (lessons) {

            // Validate lessons response.
            if (!Array.isArray(lessons)) {

                console.error("Invalid lessons response.");

                return;
            }


            // Find the current lesson.
            let currentIndex = lessons.findIndex(function (lesson) {

                return Number(lesson.lessonId) === Number(lessonId);

            });


            // Check whether the current lesson exists.
            if (currentIndex === -1) {

                console.error("Current lesson not found.");

                return;
            }


            // Update navigation button visibility.
            UpdateLessonNavigation(lessons, currentIndex);

        },


        function (xhr) {

            console.error(
                "Unable to retrieve lessons:",
                xhr.responseText
            );

        }

    );

}



// DISPLAY TARGET SEQUENCE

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



// HIGHLIGHT NEXT CHARACTER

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



// INITIALIZE ESP32 CHARACTER POLLING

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



// INITIALIZE CHARACTER POLLING SUCCESS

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



// INITIALIZE CHARACTER POLLING ERROR

function InitializeCharacterError(xhr) {

    console.error(
        "Could not initialize character polling:",
        xhr.responseText
    );

}



// START CHARACTER POLLING

function StartCharacterPolling() {

    // Prevent multiple polling intervals.
    if (pollingTimer !== null) {

        clearInterval(pollingTimer);

        pollingTimer = null;

    }


    console.log("Starting character polling.");


    // Check immediately.
    GetNewCharacters();


    // Continue checking every 100 milliseconds.
    pollingTimer = setInterval(function () {

        GetNewCharacters();

    }, 100);

}



// GET NEW ESP32 CHARACTERS

function GetNewCharacters() {

    // Prevent overlapping requests.
    if (isPolling ||
        isLessonCompleted ||
        currentPosition >= requiredCharacters) {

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



// PROCESS NEW ESP32 CHARACTERS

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
        if (item.character === null ||
            item.character === undefined) {

            console.warn("Character record has no character value.");

            return;
        }


        console.log("Received ESP32 character:", item.character);


        // Check the received character.
        CheckCharacter(item.character);

    });

}



// CHARACTER POLLING ERROR

function CharactersError(xhr) {

    console.error(
        "Could not retrieve characters:",
        xhr.responseText
    );

}



// CHECK RECEIVED CHARACTER

function CheckCharacter(character) {

    // Stop processing after completing the lesson.
    if (isLessonCompleted ||
        currentPosition >= requiredCharacters) {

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
    $("#receivedCharacter").text("You entered: " + character);

    // Keep showing the Braille pattern for the target lesson letter.
    drawBrailleCharacter(targetLetter);


    // Retrieve expected character.
    let expectedCharacter = targetSequence[currentPosition];


    console.log("Expected:", expectedCharacter);

    console.log("Received:", character);


    // Check whether the character is correct.
    if (character === expectedCharacter) {

        correctAttempts++;

        currentPosition++;


        $("#feedback")
            .text("Correct! Well done!")
            .css("color", "green");

        // Speak when the answer is correct.
        if (currentPosition < requiredCharacters) {
            SpeakCorrect();
        }

        // Highlight the next required character.
        HighlightNextLetter();

    }

    else {

        incorrectAttempts++;


        $("#feedback")
            .text("Incorrect. Try again!")
            .css("color", "red");


        // Speak when the answer is incorrect.
        SpeakIncorrect();

    }


    // Update lesson statistics.
    UpdateProgress();


    // Check whether the lesson is complete.
    if (currentPosition >= requiredCharacters) {

        CompleteLesson();

    }

}



// CALCULATE ELAPSED LESSON TIME

function GetElapsedTime()
{

    if (startTime === null)

        return 0;
    
    // Use endTime when the lesson is completed.
    let currentTime = endTime !== null ? endTime: Date.now();

    return Math.floor((currentTime - startTime) / 1000);

}



// FORMAT TIME

function FormatTime(seconds) {

    let minutes = Math.floor(seconds / 60);

    let remainingSeconds = seconds % 60;


    return String(minutes).padStart(2, "0") + ":" +String(remainingSeconds).padStart(2, "0");

}



// UPDATE LESSON PROGRESS

function UpdateProgress() {

    let accuracy = 0;

    let wpm = 0;


    // Calculate accuracy.
    if (totalAttempts > 0) 
     accuracy = (correctAttempts / totalAttempts) * 100;

    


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



// COMPLETE LESSON

function CompleteLesson() {

    // Prevent duplicate completion.
    if (isLessonCompleted) {

        return;
    }


    console.log("Completing lesson.");


    // Mark lesson as completed.
    isLessonCompleted = true;


    // Record completion time.
    endTime = Date.now();


    // Stop polling and progress timers.
    StopLessonTimers();


    // Update final statistics.
    UpdateProgress();


    // Calculate final duration.
    const duration = GetElapsedTime();


    // Prepare progress information.
    const progressData = {

        lessonId: Number(lessonId),

        startTime: new Date(startTime).toISOString(),

        endTime: new Date(endTime).toISOString(),

        completedAt: new Date(endTime).toISOString(),

        durationSeconds: duration,

        totalCharacters: requiredCharacters,

        correctAttempts: correctAttempts,

        incorrectAttempts: incorrectAttempts,

        accuracy: parseFloat($("#accuracy").text()),

        wpm: parseFloat($("#wpm").text()),

        completed: true

    };


    console.log("Final progress data:", progressData);


    // Display final results.
    $("#finalAccuracy").text($("#accuracy").text());

    $("#finalWpm").text($("#wpm").text());

    $("#finalDuration").text(FormatTime(duration));

    $("#finalCorrect").text(correctAttempts);

    $("#finalIncorrect").text(incorrectAttempts);


    // Show completion section.
    $("#lessonCompletion").prop("hidden", false);


    // Display completion message.
    $("#feedback")
        .text("Congratulations! You completed this lesson!")
        .css("color", "green");

    SpeakLessonCompleted();

    // Display completed sequence.
    $("#targetSequence").text(targetSequence);


    // Change back button text.
    $("#backButton").text("Return to Lessons");


    // Save results to the backend.
    $("#saveStatus").text("Saving your results...");


    MakeAjaxCall(

        baseUrl + "/api/progress/complete",

        "POST",

        progressData,

        "json",

        function (response) {

            console.log("Progress saved successfully:", response);

            $("#saveStatus")
                .text("Your results have been saved successfully!")
                .css("color", "green");

        },


        function (xhr) {

            console.error(
                "Failed to save progress:",
                xhr.responseText
            );


            $("#saveStatus")
                .text("Unable to save your results. Please try again.")
                .css("color", "red");

        }

    );

}



// RETRY LESSON

function RetryLesson() {

    console.log("Restarting lesson.");


    // Stop any existing timers.
    StopLessonTimers();


    // Reset lesson statistics.
    currentPosition = 0;

    correctAttempts = 0;

    incorrectAttempts = 0;

    totalAttempts = 0;


    // Reset lesson timing.
    startTime = null;

    endTime = null;


    // Allow the new attempt to complete.
    isLessonCompleted = false;


    // Hide completion section.
    $("#lessonCompletion").prop("hidden", true);


    // Reset feedback.
    $("#feedback")
        .text("Waiting for your first attempt...")
        .css("color", "");


    $("#receivedCharacter").text("");


    // Restore original target sequence.
    DisplaySequence();


    // Announce that the lesson is restarting.
    SpeakRetry(targetLetter);

    // Reset progress statistics.
    UpdateProgress();


    // Keep lastCharacterId unchanged.
    // This prevents old ESP32 characters from being counted again.


    // Start polling for new ESP32 characters.
    StartCharacterPolling();


    console.log("New lesson attempt started.");

}

const brailleAlphabet =
{
    A: [1, 0, 0, 0, 0, 0],
    B: [1, 1, 0, 0, 0, 0],
    C: [1, 0, 0, 1, 0, 0],
    D: [1, 0, 0, 1, 1, 0],
    E: [1, 0, 0, 0, 1, 0],
    F: [1, 1, 0, 1, 0, 0],
    G: [1, 1, 0, 1, 1, 0],
    H: [1, 1, 0, 0, 1, 0],
    I: [0, 1, 0, 1, 0, 0],
    J: [0, 1, 0, 1, 1, 0],
    K: [1, 0, 1, 0, 0, 0],
    L: [1, 1, 1, 0, 0, 0],
    M: [1, 0, 1, 1, 0, 0],
    N: [1, 0, 1, 1, 1, 0],
    O: [1, 0, 1, 0, 1, 0],
    P: [1, 1, 1, 1, 0, 0],
    Q: [1, 1, 1, 1, 1, 0],
    R: [1, 1, 1, 0, 1, 0],
    S: [0, 1, 1, 1, 0, 0],
    T: [0, 1, 1, 1, 1, 0],
    U: [1, 0, 1, 0, 0, 1],
    V: [1, 1, 1, 0, 0, 1],
    W: [0, 1, 0, 1, 1, 1],
    X: [1, 0, 1, 1, 0, 1],
    Y: [1, 0, 1, 1, 1, 1],
    Z: [1, 0, 1, 0, 1, 1]
};

function drawBrailleCharacter(character) {

    character = character.toUpperCase();

    const pattern = brailleAlphabet[character];

    if (!pattern) return;

    // Display the target letter.
    $("#brailleLetter").text(character);

    // Highlight the correct physical keyboard buttons.
    $("#keyboard .key[data-dot]").each(function () {

        const dotNumber = Number($(this).attr("data-dot"));

        const shouldPress = pattern[dotNumber - 1] === 1;

        $(this).toggleClass("active", shouldPress);

    });

}
// STOP ALL LESSON TIMERS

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


    StopAudio();

}



// LOGOUT

function Logout() {

    console.log("Logout button has been clicked.");


    // Stop active lesson timers.
    StopLessonTimers();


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



// CENTRALIZED AJAX FUNCTION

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


        // Convert JavaScript object into JSON.
        ajaxOptions.data = JSON.stringify(clientData);

    }


    // Include optional completion callback.
    if (typeof complete === "function") {

        ajaxOptions.complete = complete;

    }


    // Execute AJAX request.
    $.ajax(ajaxOptions);

}
