#include "gpio.h"

void gpio_init_output(gpio_num_t pin)
{
    gpio_set_direction(pin, GPIO_MODE_OUTPUT);
}

void gpio_init_input(gpio_num_t pin)
{
    gpio_set_direction(pin, GPIO_MODE_INPUT);
}

void gpio_write(gpio_num_t pin, int level)
{
    gpio_set_level(pin, level);
}

int gpio_read(gpio_num_t pin)
{
    return gpio_get_level(pin);
}

void gpio_toggle(gpio_num_t pin)
{
    int current = gpio_get_level(pin);

    gpio_set_level(pin, !current);
}