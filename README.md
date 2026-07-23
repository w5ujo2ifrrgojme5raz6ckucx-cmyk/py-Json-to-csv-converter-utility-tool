# py-Json-to-csv-converter-utility-tool

Swap is a fast, pure-frontend utility tool that converts data between JSON and CSV formats entirely within your browser. It prioritizes performance and privacy, handling large files smoothly without ever uploading your data to a server.

## ✨ Features

*   **Bidirectional Conversion:** Convert JSON to CSV and CSV to JSON seamlessly.
*   **Privacy First:** Runs 100% locally in your browser. No data is ever uploaded or stored.
*   **High Performance:** Optimized with a virtualized viewer to smoothly render and handle large files (10MB+) without freezing your browser.
*   **JSON to CSV Options:**
    *   **Flatten Nested Fields:** Automatically flattens nested objects and arrays using dot notation (e.g., `user.address.city`).
*   **CSV to JSON Options:**
    *   **Type Inference:** Automatically infers numbers and booleans from CSV text.
    *   **Header Row Detection:** Option to treat the first row as headers.
*   **Easy Input & Output:**
    *   Paste data directly or upload `.json`, `.csv`, and `.txt` files.
    *   One-click download of converted files.
    *   One-click copy to clipboard.

## 🚀 Getting Started

Since Swap is a pure frontend application, there are no build steps or dependencies to install!

1.  Clone the repository:
    ```bash
    git clone https://github.com/karanranadits/Json-to-csv-converter-utility-tool.git
    ```
2.  Open `index.html` in your web browser.

That's it! You can start converting your data immediately.

## 🛠️ Technologies Used

*   **HTML5 & CSS3:** For a clean, responsive, and modern user interface.
*   **Vanilla JavaScript:** Core logic for conversion and virtualized rendering.
*   **[PapaParse](https://www.papaparse.com/):** A powerful in-browser CSV parser used for fast and reliable CSV handling.

## 💻 Usage

1.  **Select Mode:** Choose either "JSON → CSV" or "CSV → JSON" from the top navigation.
2.  **Input Data:** Paste your data into the input area, or click "Upload file" to select a local file.
3.  **Configure Options:** Toggle options like flattening nested fields or inferring types as needed.
4.  **Convert:** Click the "Convert" button.
5.  **Export:** Review the converted data in the virtualized viewer, then click "Download" to save it as a file or "Copy" to copy it to your clipboard.
