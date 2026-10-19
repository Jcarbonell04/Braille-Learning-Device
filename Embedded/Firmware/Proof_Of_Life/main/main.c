
#include <stdio.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "driver/gpio.h"

#define DEBOUNCE_TIME_MS 100

#define RED_BUTTON    GPIO_NUM_4
#define YELLOW_BUTTON GPIO_NUM_5
#define BLUE_BUTTON   GPIO_NUM_6

void app_main(void)
{
    gpio_num_t buttons[] = {
        RED_BUTTON,
        YELLOW_BUTTON,
        BLUE_BUTTON
    };

    for (int i = 0; i < 3; i++) {
        gpio_reset_pin(buttons[i]);
        gpio_set_direction(buttons[i], GPIO_MODE_INPUT);
        gpio_set_pull_mode(buttons[i], GPIO_PULLUP_ONLY);
    }

    int last_combination = 0;
    int candidate_combination = 0;

    TickType_t candidate_since = xTaskGetTickCount();

    while (1) {
        int combination = 0;

        if (gpio_get_level(RED_BUTTON) == 0)
            combination |= 1;

        if (gpio_get_level(YELLOW_BUTTON) == 0)
            combination |= 2;

        if (gpio_get_level(BLUE_BUTTON) == 0)
            combination |= 4;

        TickType_t now = xTaskGetTickCount();

        if (combination != candidate_combination) {
            candidate_combination = combination;
            candidate_since = now;
        }

        if (combination == candidate_combination &&
            (now - candidate_since) >=
                pdMS_TO_TICKS(DEBOUNCE_TIME_MS)) {

            if (candidate_combination != last_combination) {
                switch (candidate_combination) {
                    case 0:
                        break;
                    case 1:
                        printf("Red\n");
                        break;
                    case 2:
                        printf("Yellow\n");
                        break;
                    case 4:
                        printf("Blue\n");
                        break;
                    case 3:
                        printf("Orange\n");
                        break;
                    case 5:
                        printf("Purple\n");
                        break;
                    case 6:
                        printf("Green\n");
                        break;
                    case 7:
                        printf("White\n");
                        break;
                }

                last_combination = candidate_combination;
            }
        }

        vTaskDelay(pdMS_TO_TICKS(10));
    }
}