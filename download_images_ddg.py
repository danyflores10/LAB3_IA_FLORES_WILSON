import os
import time
import requests
from duckduckgo_search import DDGS

def download_images(query, output_dir, num_images=50):
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)

    print(f"Searching for {query}...")
    with DDGS() as ddgs:
        results = list(ddgs.images(query, max_results=num_images + 20))
    
    print(f"Found {len(results)} images for {query}. Downloading...")
    
    count = 0
    for res in results:
        if count >= num_images:
            break
        
        img_url = res.get('image')
        if not img_url:
            continue
            
        try:
            response = requests.get(img_url, timeout=5)
            if response.status_code == 200:
                with open(os.path.join(output_dir, f"{query}_{count}.jpg"), 'wb') as f:
                    f.write(response.content)
                count += 1
                if count % 10 == 0:
                    print(f"Downloaded {count}/{num_images}")
        except Exception as e:
            pass
            
    print(f"Finished downloading {count} images for {query}")

if __name__ == "__main__":
    base_dir = "data/animals/train"
    classes = ["zebra animal", "panda animal", "crab animal"]
    
    for cls in classes:
        simple_name = cls.split()[0]
        target_dir = os.path.join(base_dir, simple_name)
        
        # Check if we already have images
        if os.path.exists(target_dir) and len(os.listdir(target_dir)) >= 50:
            print(f"Skipping {simple_name}, already has images.")
            continue
            
        print(f"Waiting before downloading {simple_name}...")
        time.sleep(15) # Wait to avoid rate limit
        try:
            download_images(cls, target_dir, num_images=60)
        except Exception as e:
            print(f"Failed to download {simple_name}: {e}")
