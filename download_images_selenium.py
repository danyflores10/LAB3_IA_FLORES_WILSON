import os
import time
import requests
import base64
from selenium import webdriver
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.common.by import By
from webdriver_manager.chrome import ChromeDriverManager
from selenium.webdriver.chrome.options import Options

def download_images(query, output_dir, num_images=50):
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)

    options = Options()
    # options.add_argument('--headless') # Commented out to see if it works better with UI or if user wants to see
    options.add_argument('--headless=new') # Use new headless mode
    options.add_argument('--no-sandbox')
    options.add_argument('--disable-dev-shm-usage')
    options.add_argument('--log-level=3')
    
    print(f"Starting download for {query}...")
    try:
        driver = webdriver.Chrome(service=Service(ChromeDriverManager().install()), options=options)
    except Exception as e:
        print(f"Failed to initialize driver: {e}")
        return

    search_url = f"https://www.google.com/search?q={query}&tbm=isch"
    driver.get(search_url)
    
    # Scroll down to load more images
    for _ in range(3):
        driver.execute_script("window.scrollTo(0, document.body.scrollHeight);")
        time.sleep(2)
        
    img_elements = driver.find_elements(By.CSS_SELECTOR, "img.rg_i")
    
    count = 0
    for i, img in enumerate(img_elements):
        if count >= num_images:
            break
        
        try:
            img_url = img.get_attribute('src')
            if not img_url:
                img_url = img.get_attribute('data-src')

            if img_url:
                if img_url.startswith('data:image'):
                    # Handle base64 images
                    header, encoded = img_url.split(",", 1)
                    data = base64.b64decode(encoded)
                    with open(os.path.join(output_dir, f"{query}_{count}.jpg"), 'wb') as f:
                        f.write(data)
                    count += 1
                elif img_url.startswith('http'):
                    # Handle http images
                    response = requests.get(img_url, timeout=5)
                    if response.status_code == 200:
                        with open(os.path.join(output_dir, f"{query}_{count}.jpg"), 'wb') as f:
                            f.write(response.content)
                        count += 1
        except Exception as e:
            # print(f"Error downloading image {i}: {e}")
            pass
            
    driver.quit()
    print(f"Finished downloading {count} images for {query}")

if __name__ == "__main__":
    base_dir = "data/animals/train"
    classes = ["zebra animal", "panda animal", "crab animal"]
    
    for cls in classes:
        simple_name = cls.split()[0]
        target_dir = os.path.join(base_dir, simple_name)
        print(f"Downloading images for {simple_name} into {target_dir}...")
        download_images(cls, target_dir, num_images=60)
