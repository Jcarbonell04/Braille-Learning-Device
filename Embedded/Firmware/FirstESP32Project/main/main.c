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