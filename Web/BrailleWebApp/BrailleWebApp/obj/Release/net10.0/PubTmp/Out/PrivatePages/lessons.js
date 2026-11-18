
//let baseUrl = "http://localhost:5275";
const baseUrl = window.location.origin;
let lessonId;
let targetLetter = "";

const requiredCharacters = 10;

let correctAttempts = 0;
let incorrectAttempts = 0;
let totalAttempts = 0;

let currentPosition = 0;
let targetSequence = "";

let lastCharacterId = 0;
let pollingTimer = null;
let isPolling = false;

let startTime = null;
let endTime = null;

$(() => {

    console.log("Lesson page loaded.");

    const urlParams = new URLSearchParams(window.location.search);
    lessonId = urlParams.get('lessonId');

    console.log("Selected Lesson:", lessonId);

    if (!lessonId) {
        $("#lessonTitle").text("No lesson selected.");
        return;
    }

    LoadLesson();

    $("#backButton").on("click", function () {

        if (pollingTimer !== null) {
            clearInterval(pollingTimer);
        }

        window.location.href = "/PrivatePages/start.html";
    });

    $('#logout').on('click', Logout);

});


// Load lesson information from backend.
function LoadLesson() {

    $.ajax({

        url: baseUrl + "/GetLesson/" + lessonId,
        type: "GET",
        dataType: "json",

        success: function (lesson) {

            console.log("Full lesson response:", lesson);
            console.log("Lesson letter:", lesson.letter);

            targetLetter = String(lesson.letter).toUpperCase();

            console.log("Target letter:", targetLetter);

            $("#lessonTitle").text(lesson.title);

            targetSequence = targetLetter.repeat(requiredCharacters);

            console.log("Target sequence:", targetSequence);

            DisplaySequence();
            UpdateProgress();

            InitializeCharacterPolling();

        },

        error: function (xhr) {

            console.log("Unable to load lesson:", xhr.responseText);

            $("#lessonTitle").text("Unable to load lesson.");

        }

    });

}


// Display the letters the student needs to type.
function DisplaySequence() {

    let sequenceHTML = "";

    for (let i = 0; i < targetSequence.length; i++) {

        sequenceHTML += '<span class="sequence-letter" id="letter' + i + '">' +
            targetSequence[i] + '</span> ';

    }

    $("#targetSequence").html(sequenceHTML);

    console.log("Displaying sequence:", $("#targetSequence").html());

    HighlightNextLetter();

}

// Highlight the next letter.
function HighlightNextLetter() {

    $(".sequence-letter").removeClass("active-letter completed-letter");

    for (let i = 0; i < currentPosition; i++) {
        $("#letter" + i).addClass("completed-letter");
    }

    if (currentPosition < requiredCharacters) {
        $("#letter" + currentPosition).addClass("active-letter");
    }

}


// Get the latest existing character ID before starting.
function InitializeCharacterPolling() {


    MakeAjaxCall(
        baseUrl + "/api/esp32/characters?afterId=0",
        "GET",
        null,
        "json",
        InitializeCharacterSuccess,
        InitializeCharacterError
    );
    /*
    $.ajax({

        url: baseUrl + "/api/esp32/characters?afterId=0",
        type: "GET",
        dataType: "json",

        success: function (characters) {

            characters.forEach(function (item) {

                lastCharacterId = Math.max(lastCharacterId, item.id);

            });

            console.log("Starting from character ID:", lastCharacterId);

            StartCharacterPolling();

        },

        error: function (xhr) {

            console.error("Could not initialize character polling:", xhr.responseText);

        }

    });
    */

}


// Start checking for new ESP32 characters.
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

    if (currentPosition >= requiredCharacters) {
        return;
    }

    character = String(character).trim().toUpperCase();

    if (startTime === null) {
        startTime = Date.now();
    }

    totalAttempts++;

    $("#receivedCharacter").text("You entered: " + character);

    let expectedCharacter = targetSequence[currentPosition];

    if (character === expectedCharacter) {

        correctAttempts++;
        currentPosition++;

        $("#feedback")
            .text("Correct! Well done!")
            .css("color", "green");

        HighlightNextLetter();

    }
    else {

        incorrectAttempts++;

        $("#feedback")
            .text("Incorrect. Try again!")
            .css("color", "red");

    }

    UpdateProgress();

    if (currentPosition >= requiredCharacters) {
        CompleteLesson();
    }

}


// Calculate elapsed time in seconds.
function GetElapsedTime() {

    if (startTime === null) {
        return 0;
    }

    let currentTime = endTime !== null ? endTime : Date.now();

    return Math.floor((currentTime - startTime) / 1000);

}


// Format time as minutes and seconds.
function FormatTime(seconds) {

    let minutes = Math.floor(seconds / 60);
    let remainingSeconds = seconds % 60;

    return String(minutes).padStart(2, '0') + ":" +
        String(remainingSeconds).padStart(2, '0');

}


// Calculate and display progress, accuracy and WPM.
function UpdateProgress() {

    let accuracy = 0;
    let wpm = 0;

    if (totalAttempts > 0) {
        accuracy = (correctAttempts / totalAttempts) * 100;
    }

    let elapsedSeconds = GetElapsedTime();

    if (elapsedSeconds > 0) {
        wpm = (correctAttempts / 5) / (elapsedSeconds / 60);
    }

    $("#correctCount").text(
        "Correct: " + correctAttempts + " / " + requiredCharacters
    );

    $("#incorrectCount").text(
        "Incorrect: " + incorrectAttempts
    );

    $("#accuracy").text(
        Math.round(accuracy) + "%"
    );

    $("#wpm").text(
        wpm.toFixed(1)
    );

    $("#timer").text(
        FormatTime(elapsedSeconds)
    );

    $("#progressBar").val(currentPosition);

}


// Complete lesson.
function CompleteLesson() {

    endTime = Date.now();

    UpdateProgress();

    $("#feedback")
        .text("Congratulations! You completed this lesson!")
        .css("color", "green");

    $("#targetSequence").text(targetSequence);

    $("#backButton").text("Return to Lessons");

    if (pollingTimer !== null) {
        clearInterval(pollingTimer);
        pollingTimer = null;
    }

    console.log("Lesson completed!");

    console.log("Accuracy:", $("#accuracy").text());
    console.log("WPM:", $("#wpm").text());
    console.log("Time:", $("#timer").text());

}


// Retrieve new characters from ESP32 backend.
function GetNewCharacters() {

    if (isPolling || currentPosition >= requiredCharacters) {
        return;
    }

    isPolling = true;
 

    /*
    $.ajax({

        url: "http://localhost:5080" + "/api/esp32/characters?afterId=" + lastCharacterId,

        type: "GET",
        dataType: "json",

        success: function (characters) {

            characters.forEach(function (item) {

                lastCharacterId = Math.max(lastCharacterId, item.id);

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
    */

    MakeAjaxCall("http://localhost:5080/api/esp32/characters?afterId=" + lastCharacterId,
        "GET",
        null,
        "json",
        CharactersSucess,
        CharactersError,
        function ()
        {

            isPolling = false;

        }
    );
  
    
}

function InitializeCharacterError(xhr)
{
    console.error(
        "Could not initialize character polling:",
        xhr.responseText
    );
}

function InitializeCharacterSuccess(characters) {
    characters.forEach(function (item) {
        lastCharacterId = Math.max(lastCharacterId, item.id);
    });

    console.log("Starting from character ID:", lastCharacterId);

    StartCharacterPolling();
}

function CharactersSucess(characters)
{
    characters.forEach(function (item)
    {

        lastCharacterId = Math.max(lastCharacterId, item.id);

        CheckCharacter(item.character);

    });
}
function Logout()
{
    console.log('login button has been clicked');

    MakeAjaxCall(`${baseUrl}/logout`,
        'POST',
        null,
        'JSON',
        function (response) {
            console.log('Logout successful:', response);
            window.location.replace('/index.html');
        },
        function (xhr) {
            console.error('Logout failed:', xhr.status);
            alert('Unable to log out. Please try again.');
        }
    )
}
function CharactersError(xhr)
{
    console.error("Could not retrieve characters:", xhr.responseText);
}
function MakeAjaxCall(serverURL, reqMethod, clientData, severRepnseType, success, errorHandler)
{
    console.log("Inside MakeAjaxCall function");

    // Create an object for AJAX options
    let ajaxOptions = {};

    ajaxOptions['url'] = serverURL;

    // Set the HTTP method (e.g., POST)
    ajaxOptions['type'] = reqMethod;

    // Tell the server that the request body contains JSON
    ajaxOptions['contentType'] = "application/json; charset=utf-8";

    // Convert the JavaScript object into a JSON string
    ajaxOptions['data'] = JSON.stringify(clientData);

    // Specify the expected response format
    ajaxOptions['dataType'] = severRepnseType;

    // Set the success callback
    ajaxOptions['success'] = success;

    // Set the error callback
    ajaxOptions['error'] = errorHandler;

    // Perform the AJAX request
    $.ajax(ajaxOptions);
}
