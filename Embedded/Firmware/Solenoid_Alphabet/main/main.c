
#include <stdio.h>
#include <string.h>
#include <ctype.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "driver/gpio.h"
#include "esp_log.h"

// GPIO pins for the six solenoids
#define SOLENOID_COUNT 6

gpio_num_t controlPins[6] = {
    GPIO_NUM_40,
    GPIO_NUM_39,
    GPIO_NUM_38,
    GPIO_NUM_37,
    GPIO_NUM_36,
    GPIO_NUM_35
};

// GPIO pin for the button
#define BUTTON_PIN GPIO_NUM_13

static const char *TAG = "BRAILLE";

// Braille codes for letters a-z
int braille[26][6] = {
    {1,0,0,0,0,0},  // a
    {1,1,0,0,0,0},  // b
    {1,0,0,1,0,0},  // c
    {1,0,0,1,1,0},  // d
    {1,0,0,0,1,0},  // e
    {1,1,0,1,0,0},  // f
    {1,1,0,1,1,0},  // g
    {1,1,0,0,1,0},  // h
    {0,1,0,1,0,0},  // i
    {0,1,0,1,1,0},  // j
    {1,0,1,0,0,0},  // k
    {1,1,1,0,0,0},  // l
    {1,0,1,1,0,0},  // m
    {1,0,1,1,1,0},  // n
    {1,0,1,0,1,0},  // o
    {1,1,1,1,0,0},  // p
    {1,1,1,1,1,0},  // q
    {1,1,1,0,1,0},  // r
    {0,1,1,1,0,0},  // s
    {0,1,1,1,1,0},  // t
    {1,0,1,0,0,1},  // u
    {1,1,1,0,0,1},  // v
    {0,1,0,1,1,1},  // w
    {1,0,1,1,0,1},  // x
    {1,0,1,1,1,1},  // y
    {1,0,1,0,1,1}   // z
};

// Alphabet
char alphabet[] = "abcdefghijklmnopqrstuvwxyz";

// Text to convert to Braille
char text[] = "helloworld";

// Find the index of a letter in the alphabet
int findLetterIndex(char letter)
{
    letter = tolower((unsigned char)letter);

    for (int i = 0; i < 26; i++)
    {
        if (letter == alphabet[i])
        {
            return i;
        }
    }

    return -1;
}

void setupGPIO(void)
{
    // Configure solenoid outputs
    for (int i = 0; i < SOLENOID_COUNT; i++)
    {
        gpio_reset_pin(controlPins[i]);
        gpio_set_direction(controlPins[i], GPIO_MODE_OUTPUT);
        gpio_set_level(controlPins[i], 0);
    }

    // Configure button input
    gpio_reset_pin(BUTTON_PIN);
    gpio_set_direction(BUTTON_PIN, GPIO_MODE_INPUT);
    gpio_set_pull_mode(BUTTON_PIN, GPIO_PULLUP_ONLY);
}

// Display one Braille letter
void displayBraille(int index)
{
    for (int i = 0; i < SOLENOID_COUNT; i++)
    {
        gpio_set_level(controlPins[i], braille[index][i]);

        ESP_LOGI(TAG, "Solenoid %d: %s",
                 i + 1,
                 braille[index][i] ? "ON" : "OFF");
    }
}

// Turn off all solenoids
void clearBraille(void)
{
    for (int i = 0; i < SOLENOID_COUNT; i++)
    {
        gpio_set_level(controlPins[i], 0);
    }
}

void app_main(void)
{
    setupGPIO();

    ESP_LOGI(TAG, "Starting Braille display");

    int length = strlen(text);
    int currentLetter = 0;

    while (1)
    {
        // Find current letter
        int index = findLetterIndex(text[currentLetter]);

        if (index != -1)
        {
            ESP_LOGI(TAG, "Displaying letter: %c", text[currentLetter]);

            // Update all six solenoids
            displayBraille(index);
        }

        // Wait for button press
        while (gpio_get_level(BUTTON_PIN) == 1)
        {
            vTaskDelay(pdMS_TO_TICKS(10));
        }

        // Debounce button
        vTaskDelay(pdMS_TO_TICKS(50));

        // Check if button is still pressed
        if (gpio_get_level(BUTTON_PIN) == 0)
        {
            ESP_LOGI(TAG, "Button pressed");

            // Move to next letter
            currentLetter++;

            if (currentLetter >= length)
            {
                currentLetter = 0;
            }

            // Wait for button release
            while (gpio_get_level(BUTTON_PIN) == 0)
            {
                vTaskDelay(pdMS_TO_TICKS(10));
            }

            vTaskDelay(pdMS_TO_TICKS(100));
        }
    }
}