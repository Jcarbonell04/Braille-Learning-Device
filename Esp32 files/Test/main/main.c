#include <stdio.h>
#include "gpio.h"

#define LED GPIO_NUM_4
void app_main(void)
{
    gpio_init_output(LED);

    gpio_write(LED, 1);
}
