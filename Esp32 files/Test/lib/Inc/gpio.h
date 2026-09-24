#ifndef GPIO_H
#define GPIO_H

#include "driver/gpio.h"

void gpio_init_output(gpio_num_t pin);
void gpio_init_input(gpio_num_t pin);

void gpio_write(gpio_num_t pin, int level);
int gpio_read(gpio_num_t pin);

void gpio_toggle(gpio_num_t pin);

#endif