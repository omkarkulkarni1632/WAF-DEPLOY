document.addEventListener("DOMContentLoaded", function () {
    const submitBtn = document.getElementById("submit-btn");
    const userInput = document.getElementById("user-input");
    const resultDiv = document.getElementById("result");
    const loadingDiv = document.getElementById("loading");

    submitBtn.addEventListener("click", function () {
        let userRequest = userInput.value;
        if (!userRequest.trim()) {
            resultDiv.innerHTML = `
                <div class="result-box warning">
                    <div class="result-header">
                        <div class="result-icon">⚠️</div>
                        <div class="result-title">Input Required</div>
                    </div>
                    <div class="result-details">
                        <p>Please enter a request to analyze.</p>
                    </div>
                </div>
            `;
            return;
        }

        loadingDiv.style.display = "block";
        resultDiv.innerHTML = "";

        fetch("/check_request", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ user_request: userRequest })
        })
        .then(response => response.json())
        .then(data => {
            loadingDiv.style.display = "none";
            displayResults(data);
        })
        .catch(error => {
            console.error("Error:", error);
            loadingDiv.style.display = "none";
            resultDiv.innerHTML = `
                <div class="result-box danger">
                     <div class="result-header">
                        <div class="result-icon">⚠️</div>
                        <div class="result-title">System Error</div>
                    </div>
                    <div class="result-details">
                        <p>Unable to process your request. Please try again later.</p>
                    </div>
                </div>
            `;
        });
    });

    function displayResults(data) {
        let resultClass = 'success';
        let resultIcon = '✅';
        let resultTitle = 'Request Clear';
        let riskLevel = 'None';
        let riskClass = 'none';

        if (data.status === "malicious") {
            resultClass = 'danger';
            resultIcon = '🚨';
            resultTitle = 'Malicious Request Detected';
            riskLevel = 'High';
            riskClass = 'high';
        } else if (data.status === "obfuscated") {
            resultClass = 'warning';
            resultIcon = '🔍';
            resultTitle = 'Potentially Obfuscated';
            riskLevel = 'Medium';
            riskClass = 'medium';
        }

        let detailsHTML = `
            <div class="detail-item">
                <span class="label">Status</span>
                <span class="value">${data.message}</span>
            </div>
            <div class="detail-item">
                <span class="label">Risk Level</span>
                <span class="value ${riskClass}">${riskLevel}</span>
            </div>
        `;

        if (data.status === "obfuscated") {
            detailsHTML += `
            <div class="detail-item">
                <span class="label">AI Verdict</span>
                <span class="value">${data.ml_verdict}</span>
            </div>`;
        }

        resultDiv.innerHTML = `
            <div class="result-box ${resultClass}">
                <div class="result-header">
                    <div class="result-icon">${resultIcon}</div>
                    <div class="result-title">${resultTitle}</div>
                </div>
                <div class="result-details">
                    ${detailsHTML}
                </div>
            </div>
        `;
    }

    // Security Tips Carousel
    const tips = [
        { icon: '🌐', title: 'Real-time Threats', text: "Every 39 seconds, a cyber attack occurs. That's over 2,200 attacks per day. Stay vigilant." },
        { icon: '🤖', title: 'AI vs Hackers', text: 'AI systems can detect and respond to threats 60x faster than traditional methods. The future is now.' },
        { icon: '💡', title: 'Pro Tip: Input Validation', text: 'Always sanitize user inputs. 85% of successful attacks exploit unsanitized inputs. Don\'t be the next victim.' },
        { icon: '🎯', title: 'DeFi Under Attack', text: 'Over $3.8B in crypto assets were stolen in 2022. Smart contract security is more crucial than ever.' },
        { icon: '🚀', title: 'Speed Matters', text: 'The first 10 seconds of an attack are critical. Our AI responds in under 100ms to stop threats instantly.' },
        { icon: '🕷️', title: 'Zero-Day Threats', text: 'Unknown vulnerabilities can stay hidden for 287 days on average. AI pattern detection is your best defense.' },
        { icon: '📜', title: 'Contract Security', text: '96% of smart contracts contain at least one vulnerability. Always verify before deploying.' },
        { icon: '🔒', title: 'Ransomware Alert', text: 'A company falls victim to ransomware every 11 seconds. Prevention is better than cure.' }
    ];

    const tipContainer = document.querySelector(".tip-container");
    const prevButton = document.querySelector(".tip-nav-btn.prev");
    const nextButton = document.querySelector(".tip-nav-btn.next");
    let currentIndex = 0;

    function renderTips() {
        tipContainer.innerHTML = tips.map((tip, index) => `
            <div class="tip-slide ${index === currentIndex ? 'active' : ''}">
                <div class="tip-icon">${tip.icon}</div>
                <div class="tip-content">
                    <h4>${tip.title}</h4>
                    <p>${tip.text}</p>
                </div>
            </div>
        `).join('');
    }

    function changeSlide(direction) {
        currentIndex = (currentIndex + direction + tips.length) % tips.length;
        const slides = tipContainer.querySelectorAll('.tip-slide');
        slides.forEach(slide => slide.classList.remove('active'));
        slides[currentIndex].classList.add('active');
    }

    prevButton.addEventListener("click", () => changeSlide(-1));
    nextButton.addEventListener("click", () => changeSlide(1));

    renderTips();
    setInterval(() => changeSlide(1), 5000); // Auto-rotate tips
});
