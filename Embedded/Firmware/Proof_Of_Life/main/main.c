#include <stdio.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "driver/gpio.h"

#define DEBOUNCE_TIME_MS 30

#define RED_BUTTON GPIO_NUM_4
#define YELLOW_BUTTON GPIO_NUM_5
#define BLUE_BUTTON GPIO_NUM_6

#include <stdio.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "driver/gpio.h"

#define DEBOUNCE_TIME_MS 30

#define RED_BUTTON GPIO_NUM_4
#define YELLOW_BUTTON GPIO_NUM_5
#define BLUE_BUTTON GPIO_NUM_6

void app_main(void)
{
    gpio_num_t buttons[] = {
        GPIO_NUM_4,
        GPIO_NUM_5,
        GPIO_NUM_6
    };

    for (int i = 0; i < 3; i++)
    {
        gpio_reset_pin(buttons[i]);
        gpio_set_direction(buttons[i], GPIO_MODE_INPUT);
        gpio_set_pull_mode(buttons[i], GPIO_PULLUP_ONLY);
    }

    while (1)
    {
        printf("GPIO4=%d | GPIO5=%d | GPIO6=%d\n",
               gpio_get_level(GPIO_NUM_4),
               gpio_get_level(GPIO_NUM_5),
               gpio_get_level(GPIO_NUM_6));

        vTaskDelay(pdMS_TO_TICKS(500));
    }
}

// void app_main(void)
// {
//     gpio_num_t buttons[] = {
//         RED_BUTTON,
//         YELLOW_BUTTON,
//         BLUE_BUTTON
//     };

//     int last_read[3] = {1, 1, 1};
//     int stable_state[3] = {1, 1, 1};
//     TickType_t last_change[3] = {0};

//     for (int i = 0; i < 3; i++)
//     {
//         gpio_reset_pin(buttons[i]);
//         gpio_set_direction(buttons[i], GPIO_MODE_INPUT);
//         gpio_set_pull_mode(buttons[i], GPIO_PULLUP_ONLY);
//     }

//     int last_combination = 0;

//     while (1)
//     {
//         TickType_t now = xTaskGetTickCount();

//         for (int i = 0; i < 3; i++)
//         {
//             int reading = gpio_get_level(buttons[i]);

//             if (reading != last_read[i])
//             {
//                 last_read[i] = reading;
//                 last_change[i] = now;
//             }

//             if ((now - last_change[i]) >=
//                 pdMS_TO_TICKS(DEBOUNCE_TIME_MS))
//             {
//                 stable_state[i] = last_read[i];
//             }
//         }

//         int combination = 0;

//         if (stable_state[0] == 0)
//             combination |= 1;

//         if (stable_state[1] == 0)
//             combination |= 2;

//         if (stable_state[2] == 0)
//             combination |= 4;

//         if (combination != 0 && combination != last_combination)
//         {
//             switch (combination)
//             {
//                 case 1:
//                     printf("Red\n");
//                     break;

//                 case 2:
//                     printf("Yellow\n");
//                     break;

//                 case 4:
//                     printf("Blue\n");
//                     break;

//                 case 3:
//                     printf("Orange (Red + Yellow)\n");
//                     break;

//                 case 5:
//                     printf("Magenta (Red + Blue)\n");
//                     break;

//                 case 6:
//                     printf("Green (Yellow + Blue)\n");
//                     break;

//                 case 7:
//                     printf("White (Red + Yellow + Blue)\n");
//                     break;
//             }
//         }

//         last_combination = combination;

//         vTaskDelay(pdMS_TO_TICKS(10));
//     }
}
