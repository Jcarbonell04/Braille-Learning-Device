#include <stdio.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "driver/gpio.h"
#include "esp_log.h"

#define GPIOLEDINT GPIO_NUM_2
#define GPIOLEDEXT GPIO_NUM_3

void app_main(void)
{
   gpio_reset_pin(GPIOLEDINT);
   gpio_set_direction(GPIOLEDINT, GPIO_MODE_OUTPUT);

   gpio_reset_pin(GPIOLEDEXT);
   gpio_set_direction(GPIOLEDEXT, GPIO_MODE_OUTPUT);

   //ESP_LoGI("app_main", "GPIO Pins Confirgured");

   for(;;)
   {
     vTaskDelay(pdMS_TO_TICKS(500));
     gpio_set_level(GPIOLEDINT, 1);
     //ESP_LoGI("app_main", "User Led On");

     vTaskDelay(pdMS_TO_TICKS(500));
     gpio_set_level(GPIOLEDINT, 0);
     //ESP_LoGI("app_main", "User Led off");
     gpio_set_level(GPIOLEDINT, 1);
   }

}