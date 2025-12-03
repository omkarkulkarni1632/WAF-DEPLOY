document.addEventListener('DOMContentLoaded', function() {
    const checkRequestBtn = document.getElementById('checkRequestBtn');
    if (checkRequestBtn) {
        checkRequestBtn.addEventListener('click', function() {
            const requestInput = document.getElementById('requestInput');
            const resultDiv = document.getElementById('result');
            
            if (requestInput && resultDiv) {
                const payload = requestInput.value;
                
                // Basic validation: Check for malicious patterns
                const isMalicious = /<script>|' OR 1=1 --|; ls -la/.test(payload);
                
                if (isMalicious) {
                    resultDiv.innerHTML = '<p style="color: red;">Malicious request detected and blocked!</p>';
                } else {
                    resultDiv.innerHTML = '<p style="color: green;">Request is safe.</p>';
                }
            }
        });
    }
});