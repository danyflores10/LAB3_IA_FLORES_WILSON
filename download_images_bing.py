from bing_image_downloader import downloader
import os
import shutil

def download_images():
    base_dir = "data/animals/train"
    classes = ["zebra animal", "panda animal", "crab animal"]
    
    for query in classes:
        simple_name = query.split()[0]
        output_dir = os.path.join(base_dir, simple_name)
        
        # Check if we already have images (skip if > 50)
        if os.path.exists(output_dir) and len(os.listdir(output_dir)) >= 50:
            print(f"Skipping {simple_name}, already has images.")
            continue
            
        print(f"Downloading {query}...")
        downloader.download(query, limit=60,  output_dir="temp_download", adult_filter_off=True, force_replace=False, timeout=10, verbose=True)
        
        # Move files to correct directory
        source_dir = os.path.join("temp_download", query)
        if os.path.exists(source_dir):
            if not os.path.exists(output_dir):
                os.makedirs(output_dir)
            
            for file in os.listdir(source_dir):
                shutil.move(os.path.join(source_dir, file), os.path.join(output_dir, file))
            
            # Cleanup
            try:
                shutil.rmtree("temp_download")
            except Exception as e:
                print(f"Warning: Could not remove temp_download: {e}")

if __name__ == "__main__":
    download_images()
