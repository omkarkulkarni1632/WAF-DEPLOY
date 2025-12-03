# Project Workflow and Libraries

This document outlines the end-to-end workflow of the WAFinity application and lists the key libraries it depends on to function.

---

## **Project Workflow**

The application operates in a two-stage process to analyze incoming web requests for potential threats.

### **Stage 1: Signature-Based Detection**

1.  **Request Entry**: A user submits a request through the web interface.
2.  **Initial Scan**: The backend receives the request and first scans it against a predefined list of malicious patterns (regex signatures) stored in `signature_checker.py`. These patterns are designed to detect common, known attacks like SQL Injection and Cross-Site Scripting (XSS).
3.  **Immediate Verdict**:
    *   If a malicious signature is found, the request is immediately flagged as **"malicious"** and blocked.
    *   If the request contains suspicious patterns (like URL or hex encoding) but isn't overtly malicious, it is flagged as **"obfuscated"** and sent to the next stage for deeper analysis.
    *   If no patterns are matched, the request is considered **"valid"** and allowed.

### **Stage 2: AI-Powered Anomaly Detection**

This stage is only triggered if a request is flagged as "obfuscated" in Stage 1.

1.  **Feature Extraction**: The system extracts a set of numerical features from the request. These features, defined in `preprocessor.py`, include:
    *   Length of different parts of the request (URI, GET/POST data).
    *   **Shannon Entropy**: A measure of the request's randomness, which is often higher in encoded or malicious payloads.
    *   Ratio of numeric to alphabetic characters.
    *   Count of special characters.
2.  **ML Model Prediction**: The extracted features are fed into a pre-trained machine learning model (`ml_model.pkl`). This model analyzes the feature vector to determine if the obfuscated request is likely malicious.
3.  **Final Verdict**: Based on the model's prediction, the request is given a final verdict, which is then sent back to the user.

### **Frontend and Logging**

*   **User Interface**: The frontend, built with HTML, CSS, and JavaScript, provides the user interface for submitting requests and displays the final verdict in a clear, color-coded format (Green for valid, Yellow for suspicious, Red for malicious).
*   **Logging**: Every request and its final verdict are logged to a file (`logs/detections.log`) for monitoring and future analysis.

---

## **Libraries Used**

The project relies on the following core Python libraries, as defined in `requirements.txt`:

*   **Flask**: A lightweight web framework used to build the backend server, handle HTTP requests, and serve the user interface.
*   **scikit-learn**: The primary machine learning library. It is used for the anomaly detection model that identifies complex and unknown threats.
*   **joblib**: Used for efficiently saving and loading the pre-trained machine learning model (`ml_model.pkl`).
*   **numpy**: A fundamental package for numerical computing in Python. It is a core dependency for `scikit-learn` and is used to handle the feature arrays fed into the ML model.
*   **scipy**: A library for scientific and technical computing, also a dependency for `scikit-learn`, providing essential mathematical algorithms.
