 // DOM elements
        const loginForm = document.getElementById('loginForm');
        const passwordInput = document.getElementById('passwordInput');
        const passwordToggle = document.getElementById('passwordToggle');
        const statusMessage = document.getElementById('statusMessage');
        const googleLoginBtn = document.getElementById('googleLogin');

        // Toggle password visibility
        passwordToggle.addEventListener('click', function () {
            const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
            passwordInput.setAttribute('type', type);

            // Toggle eye icon
            const eyeIcon = this.querySelector('i');
            if (type === 'text') {
                eyeIcon.classList.remove('fa-eye');
                eyeIcon.classList.add('fa-eye-slash');
            } else {
                eyeIcon.classList.remove('fa-eye-slash');
                eyeIcon.classList.add('fa-eye');
            }
        });

        // Show message function
        function showMessage(type, text) {
            statusMessage.className = "show " + type;
            statusMessage.textContent = text;
            statusMessage.style.display = "block";

            setTimeout(() => {
                statusMessage.classList.remove("show");
                setTimeout(() => {
                    statusMessage.style.display = "none";
                }, 400);
            }, 4000);
        }

        // Form submission
        loginForm.addEventListener('submit', function (e) {
            e.preventDefault();

            const email = document.getElementById('emailInput').value;
            const password = document.getElementById('passwordInput').value;

            // Simple validation
            if (!email || !password) {
                showMessage("error", "Please fill in all fields");
                return;
            }

            // Email validation
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email)) {
                showMessage("error", "Please enter a valid email address");
                return;
            }

            // Simulate login process
            const loginBtn = this.querySelector('button[type="submit"]');
            const originalText = loginBtn.innerHTML;

            loginBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Signing In...';
            loginBtn.disabled = true;

            // Create form data to submit
            const formData = new FormData();
            formData.append('email', email);
            formData.append('password', password);

            // In a real application, you would send this data to your server
            fetch('/login', {
                method: 'POST',
                body: formData
            })
                .then(response => {
                    if (!response.ok) {
                        throw new Error('Login failed');
                    }
                    return response.json();
                })
                .then(data => {
                    showMessage("success", "Login successful! Redirecting...");

                    // Reset button
                    loginBtn.innerHTML = originalText;
                    loginBtn.disabled = false;

                    // Redirect after successful login
                    setTimeout(() => {
                        window.location.href = "scraper.html";
                    }, 1500);
                })
                .catch(error => {
                    showMessage("error", "Login failed. Please check your credentials.");

                    // Reset button
                    loginBtn.innerHTML = originalText;
                    loginBtn.disabled = false;
                });
        });
