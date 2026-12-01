
const baseUrl = window.location.origin;

let typedText = "";
let cursorPosition = 0;
let lastCharacterId = 0;
let isPolling = false;
let pollingTimer = null;

$(() => {
    $("#clearButton").on("click", ClearText);

    $("#backButton").on("click", function () {
        StopTypingPolling();
        window.location.href = "/PrivatePages/start.html";
    });

    InitializeTypingPolling();
});

function UpdateTypedText() {
    const textBox = $("#typedText");
    const el = textBox[0];

    textBox.val(typedText);

    // A textarea only shows its selection while focused.
    el.focus({ preventScroll: true });

    // Select the character just before the cursor (the one just typed,
    // or the one you've moved onto with LEFT/RIGHT).
    const start = Math.max(0, cursorPosition - 1);
    el.setSelectionRange(start, cursorPosition);
}

function InsertText(value) {
    typedText =
        typedText.substring(0, cursorPosition) +
        value +
        typedText.substring(cursorPosition);

    cursorPosition += value.length;
    UpdateTypedText();
}

function ProcessInput(value) {
    value = String(value).trim().toUpperCase();

    if (value === "BACKSPACE") {
        if (cursorPosition > 0) {
            typedText =
                typedText.substring(0, cursorPosition - 1) +
                typedText.substring(cursorPosition);

            cursorPosition--;
        }

        $("#status").text("Backspace received from keyboard.");
    }
    else if (value === "SPACE") {
        InsertText(" ");
        $("#status").text("Space received from keyboard.");
        return;
    }
    else if (value === "ENTER") {
        InsertText("\n");
        $("#status").text("Enter received from keyboard.");
        return;
    }
    else if (value === "LEFT") {
        if (cursorPosition > 0) {
            cursorPosition--;
        }

        $("#status").text("Cursor moved left.");
    }
    else if (value === "RIGHT") {
        if (cursorPosition < typedText.length) {
            cursorPosition++;
        }

        $("#status").text("Cursor moved right.");
    }
    else if (/^[A-Z]$/.test(value)) {
        InsertText(value);
        $("#status").text("Last character: " + value);
        return;
    }

    UpdateTypedText();
}

function ClearText() {
    typedText = "";
    cursorPosition = 0;
    UpdateTypedText();
    $("#status").text("Text cleared.");
}

function InitializeTypingPolling() {
    fetch(baseUrl + "/api/esp32/characters?afterId=0")
        .then(response => {
            if (!response.ok) {
                throw new Error("Initialization request failed.");
            }

            return response.json();
        })
        .then(records => {
            if (!Array.isArray(records)) {
                throw new Error("Unexpected API response.");
            }

            records.forEach(record => {
                const id = Number(record.id);

                if (Number.isFinite(id)) {
                    lastCharacterId = Math.max(lastCharacterId, id);
                }
            });

            $("#status").text("Connected. Use the physical Braille keyboard to type.");
            StartTypingPolling();
        })
        .catch(error => {
            console.error("Free Typing initialization error:", error);
            $("#status").text("Could not connect to the keyboard service.");
        });
}

function StartTypingPolling() {
    if (pollingTimer !== null) {
        clearInterval(pollingTimer);
    }

    GetTypingCharacters();
    pollingTimer = setInterval(GetTypingCharacters, 150);
}

function GetTypingCharacters() {
    if (isPolling) {
        return;
    }

    isPolling = true;

    fetch(baseUrl + "/api/esp32/characters?afterId=" + lastCharacterId)
        .then(response => {
            if (!response.ok) {
                throw new Error("Character retrieval failed.");
            }

            return response.json();
        })
        .then(records => {
            if (!Array.isArray(records)) {
                return;
            }

            records.sort((a, b) => Number(a.id) - Number(b.id));

            records.forEach(record => {
                const id = Number(record.id);

                if (!Number.isFinite(id) || id <= lastCharacterId) {
                    return;
                }

                lastCharacterId = id;

                if (record.character !== null && record.character !== undefined) {
                    ProcessInput(record.character);
                }
            });
        })
        .catch(error => {
            console.error("Free Typing polling error:", error);
            $("#status").text("Error receiving keyboard input.");
        })
        .finally(() => {
            isPolling = false;
        });
}

function StopTypingPolling() {
    if (pollingTimer !== null) {
        clearInterval(pollingTimer);
        pollingTimer = null;
    }
}
