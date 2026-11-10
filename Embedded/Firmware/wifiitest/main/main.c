
#include <stdio.h>
#include <string.h>
#include <stdbool.h>

// FreeRTOS headers for creating and managing tasks
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"

// ESP-IDF Wi-Fi and networking libraries
#include "esp_wifi.h"
#include "esp_event.h"
#include "esp_log.h"
#include "esp_netif.h"

// HTTP client library for sending HTTP/HTTPS requests
#include "esp_http_client.h"

// Certificate bundle for validating HTTPS server certificates
#include "esp_crt_bundle.h"

// Non-volatile storage used by the Wi-Fi driver
#include "nvs_flash.h"

#include "esp_mac.h"


// Wi-Fi network credentials
#define WIFI_SSID      "CNT-IoT"
#define WIFI_PASSWORD  ""
//#define WIFI_SSID       "Weizor"
//#define WIFI_PASSWORD  "miagborfa"
#define SERVER_URL "http://192.168.4.60:5080/api/esp32"

// Logging tag used to identify messages from this application
static const char *TAG = "WIFI";
// Tracks whether the internet test task has already started.
// Prevents multiple HTTP tests from starting for the same connection.
static bool internet_test_started = false;

// Function declarations
static void test_internet(void);
static void internet_test_task(void *pvParameters);
static void get_mac_address(void);


// WI-FI EVENT HANDLER
// Handles Wi-Fi events and IP address assignment.
// ESP-IDF automatically calls this function when a registered
// Wi-Fi or IP event occurs.
static void wifi_event_handler(void *arg,esp_event_base_t event_base, int32_t event_id,void *event_data)
{
    // Event: ESP32 station has started.
    // Attempt to connect to the configured Wi-Fi network.
    if (event_base == WIFI_EVENT &&event_id == WIFI_EVENT_STA_START)
    {
        ESP_LOGI(TAG, "Connecting to Wi-Fi...");
        esp_wifi_connect();
    }

    // Event: ESP32 has disconnected from Wi-Fi.
    // Reset the internet test flag and attempt to reconnect.
    else if (event_base == WIFI_EVENT &&event_id == WIFI_EVENT_STA_DISCONNECTED)
    {
        internet_test_started = false;

        ESP_LOGW(TAG, "Wi-Fi disconnected. Retrying...");
        esp_wifi_connect();
    }

    // Event: ESP32 has successfully received an IP address.
    // This confirms that it has connected to the local network.
    else if (event_base == IP_EVENT &&event_id == IP_EVENT_STA_GOT_IP)
    {
        // Convert the event data into an IP information structure.
        ip_event_got_ip_t *event = (ip_event_got_ip_t *)event_data;

        ESP_LOGI(TAG, "Wi-Fi connected!");

        // Display the IP address assigned to the ESP32.
        ESP_LOGI( TAG,"IP address: " IPSTR, IP2STR(&event->ip_info.ip));

        // Start the internet test only once per connection.
        if (!internet_test_started)
        {
            internet_test_started = true;

            // Create a separate FreeRTOS task to perform
            // the HTTP request without blocking the Wi-Fi event handler.
            xTaskCreate(internet_test_task, "internet_test",8192,NULL, 5,NULL);
        }
    }
}



// INTERNET TEST TASK
// Runs the internet test in a separate FreeRTOS task.
// This keeps the Wi-Fi event handler available for other events.
static void internet_test_task(void *pvParameters)
{
    // Perform an HTTPS request to test internet connectivity.
    test_internet();

    // Delete this task after the test is completed.
    vTaskDelete(NULL);
}

// TEST INTERNET CONNECTION
// Sends an HTTPS GET request to example.com.
// A successful HTTP response indicates that the ESP32
// can communicate with an external web server.
static void test_internet(void)
{
    ESP_LOGI(TAG, "Testing internet connection...");

    // Configure the HTTP client.
    esp_http_client_config_t config =
   {
        // External website used for the connectivity test.
        .url = "https://example.com",

        // Maximum time to wait for the HTTP request.
        .timeout_ms = 10000,

        // Enable certificate verification using the
        // ESP-IDF certificate bundle.
        .crt_bundle_attach = esp_crt_bundle_attach
    };

    // Create and initialize the HTTP client.
    esp_http_client_handle_t client = esp_http_client_init(&config);

    // Check whether the HTTP client was initialized successfully.
    if (client == NULL)
    {
        ESP_LOGE(TAG, "Failed to initialize HTTP client");
        return;
    }

    // Perform the HTTPS request.
    // This function blocks until the request completes or fails.
    esp_err_t err = esp_http_client_perform(client);

    // Check whether the HTTP request completed successfully.
    if (err == ESP_OK)
    {
        // Retrieve the HTTP response status code.
        int status = esp_http_client_get_status_code(client);

        ESP_LOGI(TAG, "HTTP Status: %d", status);

        // HTTP status 200 means the server successfully
        // processed the request.
        if (status == 200)
        {
            ESP_LOGI(TAG, "Internet connection successful!");
        }
    }
    else
    {
        // Display the error if the HTTP request failed.
        ESP_LOGE(TAG,"HTTP request failed: %s", esp_err_to_name(err));
    }

    // Release the HTTP client and its allocated resources.
    esp_http_client_cleanup(client);
}

// GET ESP32 MAC ADDRESS
static void get_mac_address(void)
{
    uint8_t mac[6];

    // Retrieve the Wi-Fi station MAC address.
    ESP_ERROR_CHECK(esp_read_mac(mac, ESP_MAC_WIFI_STA));

    // Display the MAC address.
    ESP_LOGI(TAG, "ESP32 MAC Address: %02X:%02X:%02X:%02X:%02X:%02X",
             mac[0], mac[1], mac[2],
             mac[3], mac[4], mac[5]);
}


// MAIN APPLICATION
// Entry point of the ESP32 application.
// Initializes storage, networking, Wi-Fi configuration,
// event handlers, and starts the Wi-Fi connection.
void app_main(void)
{
   ESP_LOGI(TAG, "Starting ESP32 application...");

    // Display the ESP32 Wi-Fi MAC address.
    get_mac_address();
  
    // INITIALIZE NON-VOLATILE STORAGE (NVS)
    // NVS is used by ESP-IDF to store persistent configuration
    // information, including Wi-Fi-related data.

    esp_err_t ret = nvs_flash_init();

    // Handle cases where the NVS storage needs to be erased
    // and initialized again.
    if (ret == ESP_ERR_NVS_NO_FREE_PAGES || ret == ESP_ERR_NVS_NEW_VERSION_FOUND)
    {
        ESP_ERROR_CHECK(nvs_flash_erase());

        ret = nvs_flash_init();
    }

    // Stop execution if NVS initialization fails.
    ESP_ERROR_CHECK(ret);


   
    // INITIALIZE NETWORK INTERFACE
    // Initialize the ESP-IDF TCP/IP stack.
    ESP_ERROR_CHECK(esp_netif_init());

    // Create the default event loop.
    // Wi-Fi and IP events are delivered through this loop.
    ESP_ERROR_CHECK(esp_event_loop_create_default());

    // Create a default Wi-Fi station network interface.
    // Station mode allows the ESP32 to connect to a router.
    esp_netif_create_default_wifi_sta();


    // INITIALIZE WI-FI DRIVER
    // Load the default Wi-Fi initialization configuration.
    wifi_init_config_t cfg = WIFI_INIT_CONFIG_DEFAULT();

    // Initialize the ESP32 Wi-Fi driver.
    ESP_ERROR_CHECK(esp_wifi_init(&cfg));


  
    // REGISTER EVENT HANDLERS
    // Register the handler for all Wi-Fi events.
    // This allows the application to respond to connection,
    // disconnection, and Wi-Fi startup events.
    ESP_ERROR_CHECK(esp_event_handler_register(WIFI_EVENT,ESP_EVENT_ANY_ID, &wifi_event_handler,NULL));

    // Register the handler for IP address assignment.
    // This event occurs when the ESP32 receives an IP address.
    ESP_ERROR_CHECK(esp_event_handler_register( IP_EVENT, IP_EVENT_STA_GOT_IP,&wifi_event_handler, NULL));


   
    // CONFIGURE WI-FI CREDENTIALS
    // Create a Wi-Fi configuration structure.
    // Initialize all fields to zero before assigning values.
    wifi_config_t wifi_config = {0};

    // Copy the Wi-Fi network name into the SSID field.
    snprintf( (char *)wifi_config.sta.ssid, sizeof(wifi_config.sta.ssid),"%s",WIFI_SSID);

    // Copy the Wi-Fi password into the password field.
    snprintf((char *)wifi_config.sta.password,sizeof(wifi_config.sta.password),"%s", WIFI_PASSWORD);

   
    // SET WI-FI MODE
    // Configure the ESP32 to operate in station mode.
    // The ESP32 will connect to an existing Wi-Fi router.
    ESP_ERROR_CHECK(esp_wifi_set_mode(WIFI_MODE_STA));

   
    // APPLY WI-FI CONFIGURATION
    // Pass the configured SSID and password to the Wi-Fi driver.
    ESP_ERROR_CHECK( esp_wifi_set_config(WIFI_IF_STA, &wifi_config));

  
    // START WI-FI
    // Start the Wi-Fi driver.
    // Once started, WIFI_EVENT_STA_START will be triggered,
    // causing the event handler to attempt a connection.
    ESP_ERROR_CHECK(esp_wifi_start());

    ESP_LOGI(TAG, "Wi-Fi initialization complete.");
}
