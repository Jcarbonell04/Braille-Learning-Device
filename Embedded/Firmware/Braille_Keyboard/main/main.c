
// #include <stdio.h>
// #include <string.h>
// #include <ctype.h>
// #include "freertos/FreeRTOS.h"
// #include "freertos/task.h"
// #include "driver/gpio.h"
// #include "esp_log.h"

// #define BUTTON_COUNT 6
// #define SOLENOID_COUNT 6

// // GPIO pins for the six Braille buttons
// gpio_num_t buttonPins[6] = {
//     GPIO_NUM_5,
//     GPIO_NUM_6,
//     GPIO_NUM_7,
//     GPIO_NUM_47,
//     GPIO_NUM_21,
//     GPIO_NUM_41
// };

// // GPIO pins for the six solenoids
// // Assign these after moving the solenoid connections
// gpio_num_t controlPins[6] = {
//     GPIO_NUM_40,
//     GPIO_NUM_39,
//     GPIO_NUM_38,
//     GPIO_NUM_37,
//     GPIO_NUM_36,
//     GPIO_NUM_35
// };

// static const char *TAG = "BRAILLE";

// // Braille codes for letters a-z
// int braille[26][6] = {
//     {1,0,0,0,0,0},  // a
//     {1,1,0,0,0,0},  // b
//     {1,0,0,1,0,0},  // c
//     {1,0,0,1,1,0},  // d
//     {1,0,0,0,1,0},  // e
//     {1,1,0,1,0,0},  // f
//     {1,1,0,1,1,0},  // g
//     {1,1,0,0,1,0},  // h
//     {0,1,0,1,0,0},  // i
//     {0,1,0,1,1,0},  // j
//     {1,0,1,0,0,0},  // k
//     {1,1,1,0,0,0},  // l
//     {1,0,1,1,0,0},  // m
//     {1,0,1,1,1,0},  // n
//     {1,0,1,0,1,0},  // o
//     {1,1,1,1,0,0},  // p
//     {1,1,1,1,1,0},  // q
//     {1,1,1,0,1,0},  // r
//     {0,1,1,1,0,0},  // s
//     {0,1,1,1,1,0},  // t
//     {1,0,1,0,0,1},  // u
//     {1,1,1,0,0,1},  // v
//     {0,1,0,1,1,1},  // w
//     {1,0,1,1,0,1},  // x
//     {1,0,1,1,1,1},  // y
//     {1,0,1,0,1,1}   // z
// };

// // Alphabet
// char alphabet[] = "abcdefghijklmnopqrstuvwxyz";

// // Find the matching Braille letter
// int findLetter(int pattern[6])
// {
//     for (int i = 0; i < 26; i++)
//     {
//         int match = 1;

//         for (int j = 0; j < 6; j++)
//         {
//             if (pattern[j] != braille[i][j])
//             {
//                 match = 0;
//                 break;
//             }
//         }

//         if (match == 1)
//         {
//             return i;
//         }
//     }

//     return -1;
// }

// void setupGPIO(void)
// {
//     // Configure button inputs
//     for (int i = 0; i < BUTTON_COUNT; i++)
//     {
//         gpio_reset_pin(buttonPins[i]);
//         gpio_set_direction(buttonPins[i], GPIO_MODE_INPUT);
//         gpio_set_pull_mode(buttonPins[i], GPIO_PULLUP_ONLY);
//     }
// }

// // Display one Braille letter using solenoids
// void displayBraille(int index)
// {
//     for (int i = 0; i < SOLENOID_COUNT; i++)
//     {
//         gpio_set_level(controlPins[i], braille[index][i]);

//         ESP_LOGI(TAG, "Solenoid %d: %s",
//                  i + 1,
//                  braille[index][i] ? "ON" : "OFF");
//     }
// }

// // Turn off all solenoids
// void clearBraille(void)
// {
//     for (int i = 0; i < SOLENOID_COUNT; i++)
//     {
//         gpio_set_level(controlPins[i], 0);
//     }
// }

// void app_main(void)
// {
//     setupGPIO();

//     ESP_LOGI(TAG, "Braille keyboard started");

//     int pattern[6];

//     while (1)
//     {
//         int pressed = 0;

//         // Read all six buttons
//         for (int i = 0; i < BUTTON_COUNT; i++)
//         {
//             if (gpio_get_level(buttonPins[i]) == 0)
//             {
//                 pattern[i] = 1;
//                 pressed = 1;
//             }
//             else
//             {
//                 pattern[i] = 0;
//             }
//         }

//         // Check if a button is pressed
//         if (pressed == 1)
//         {
//             // Wait for all buttons to be released
//             while (1)
//             {
//                 int released = 1;

//                 for (int i = 0; i < BUTTON_COUNT; i++)
//                 {
//                     if (gpio_get_level(buttonPins[i]) == 0)
//                     {
//                         released = 0;
//                     }
//                 }

//                 if (released == 1)
//                 {
//                     break;
//                 }

//                 vTaskDelay(pdMS_TO_TICKS(10));
//             }

//             // Debounce buttons
//             vTaskDelay(pdMS_TO_TICKS(50));

//             // Find matching letter
//             int index = findLetter(pattern);

//             if (index != -1)
//             {
//                 ESP_LOGI(TAG, "Letter: %c", alphabet[index]);

//                 // Enable after assigning separate solenoid GPIO pins
//                 // displayBraille(index);
//             }
//             else
//             {
//                 ESP_LOGI(TAG, "No matching letter");
//             }
//         }

//         vTaskDelay(pdMS_TO_TICKS(10));
//     }
// }



#include <stdio.h>
#include <string.h>
#include <ctype.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "driver/gpio.h"
#include "esp_log.h"

#define BUTTON_COUNT 6
#define SOLENOID_COUNT 6
#define DEBOUNCE_TIME_MS 100

// GPIO pins for the six Braille buttons
gpio_num_t buttonPins[6] = {
    GPIO_NUM_5,
    GPIO_NUM_6,
    GPIO_NUM_7,
    GPIO_NUM_47,
    GPIO_NUM_21,
    GPIO_NUM_41
};

// GPIO pins for the six solenoids
gpio_num_t controlPins[6] = {
    GPIO_NUM_40,
    GPIO_NUM_39,
    GPIO_NUM_38,
    GPIO_NUM_37,
    GPIO_NUM_36,
    GPIO_NUM_35
};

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

// Find the matching Braille letter
int findLetter(int pattern[6])
{
    for (int i = 0; i < 26; i++)
    {
        int match = 1;

        for (int j = 0; j < 6; j++)
        {
            if (pattern[j] != braille[i][j])
            {
                match = 0;
                break;
            }
        }

        if (match == 1)
        {
            return i;
        }
    }

    return -1;
}

void setupGPIO(void)
{
    // Configure button inputs
    for (int i = 0; i < BUTTON_COUNT; i++)
    {
        gpio_reset_pin(buttonPins[i]);
        gpio_set_direction(buttonPins[i], GPIO_MODE_INPUT);
        gpio_set_pull_mode(buttonPins[i], GPIO_PULLUP_ONLY);
    }

    // Configure solenoid outputs
    for (int i = 0; i < SOLENOID_COUNT; i++)
    {
        gpio_reset_pin(controlPins[i]);
        gpio_set_direction(controlPins[i], GPIO_MODE_OUTPUT);
        gpio_set_level(controlPins[i], 0);
    }
}

// Display one Braille letter using solenoids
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

    ESP_LOGI(TAG, "Braille keyboard started");

    int candidate_combination = 0;
    int collected_combination = 0;

    TickType_t candidate_since = xTaskGetTickCount();

    while (1)
    {
        int combination = 0;

        // Read all six buttons
        for (int i = 0; i < BUTTON_COUNT; i++)
        {
            if (gpio_get_level(buttonPins[i]) == 0)
            {
                combination |= (1 << i);
            }
        }

        TickType_t now = xTaskGetTickCount();

        // Check if the combination has changed
        if (combination != candidate_combination)
        {
            candidate_combination = combination;
            candidate_since = now;
        }

        // Check if the buttons have remained stable
        if (combination == candidate_combination)
        {
            if (candidate_combination != 0 &&
                (now - candidate_since) >= pdMS_TO_TICKS(50))
            {
                // Remember all pressed buttons
                collected_combination |= candidate_combination;
            }

            // Wait for all buttons to be released
            if (candidate_combination == 0 &&
                collected_combination != 0 &&
                (now - candidate_since) >= pdMS_TO_TICKS(200))
            {
                int pattern[6];

                // Convert collected buttons into Braille pattern
                for (int i = 0; i < BUTTON_COUNT; i++)
                {
                    pattern[i] =
                        (collected_combination & (1 << i)) ? 1 : 0;
                }

                ESP_LOGI(TAG, "Button combination: %d",
                         collected_combination);

                // Find matching letter
                int index = findLetter(pattern);

                if (index != -1)
                {
                    ESP_LOGI(TAG, "Letter: %c", alphabet[index]);

                    displayBraille(index);
                }
                else
                {
                    ESP_LOGI(TAG, "No matching letter");
                }

                // Reset for the next letter
                collected_combination = 0;
            }
        }

        vTaskDelay(pdMS_TO_TICKS(10));
    }
}
