$(document).ready(function() {
    let currentStep = 1;
    let generatedCaptcha = "";

    function initCaptcha() {
        const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        let code = "";
        for (let i = 0; i < 5; i++) {
            code += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        generatedCaptcha = code;
        $("#captchaText").text(code);
    }
    initCaptcha();

    $('#targetType').change(function() {
        let val = $(this).val();
        if (val === 'phone') {
            $('#labelTargetValue').text('Số điện thoại lừa đảo');
            $('#targetValue').attr('placeholder', 'Ví dụ: 0912345678');
        } else if (val === 'bank') {
            $('#labelTargetValue').text('Số tài khoản ngân hàng');
            $('#targetValue').attr('placeholder', 'Ví dụ: 0123456789 (Vietcombank)');
        } else if (val === 'url') {
            $('#labelTargetValue').text('Đường dẫn website độc hại');
            $('#targetValue').attr('placeholder', 'Ví dụ: https://trang-web-gia-mao.com');
        } else {
            $('#labelTargetValue').text('Link tài khoản mạng xã hội');
            $('#targetValue').attr('placeholder', 'Ví dụ: facebook.com/scammer');
        }
    });

    $('.next-btn').click(function() {
        if (validateStep(currentStep)) {
            if (currentStep < 4) {
                currentStep++;
                updateStepUI();
            }
        }
    });

    $('.prev-btn').click(function() {
        if (currentStep > 1) {
            currentStep--;
            updateStepUI();
        }
    });

    function updateStepUI() {
        $('.step-content').removeClass('active');
        $(`.step-content[data-step="${currentStep}"]`).addClass('active');

        $('.step-item').each(function() {
            let stepNum = parseInt($(this).attr('data-step'));
            if (stepNum < currentStep) {
                $(this).removeClass('active').addClass('completed').html('<i class="fas fa-check"></i>');
            } else if (stepNum === currentStep) {
                $(this).removeClass('completed').addClass('active').text(stepNum);
            } else {
                $(this).removeClass('active completed').text(stepNum);
            }
        });
    }

    $('#reportForm').submit(async function(e) {
        e.preventDefault();
        let userCaptcha = $('#captchaInput').val().trim();

        if (userCaptcha !== generatedCaptcha) {
            $('#captchaInput').addClass('is-invalid');
            return;
        } else {
            $('#captchaInput').removeClass('is-invalid');
        }

        const button = $(this).find('[type="submit"]');
        const feedback = $('#reportError').addClass('d-none');
        button.prop('disabled', true);
        try {
            const files = [...document.querySelector('#evidenceFiles').files];
            if (files.length > 3 || files.some(file => !['image/jpeg', 'image/png'].includes(file.type) || file.size > 1048576)) {
                throw new Error('Chọn tối đa 3 ảnh PNG/JPEG, mỗi ảnh tối đa 1 MB.');
            }
            const images = await Promise.all(files.map(file => new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = () => reject(new Error('Không đọc được ảnh bằng chứng.'));
                reader.readAsDataURL(file);
            })));
            const token = localStorage.getItem('safecheck-token') || sessionStorage.getItem('safecheck-token');
            const description = $('#incidentDesc').val().trim();
            if (description.length < 20) throw new Error('Mô tả tối thiểu 20 ký tự.');
            const result = await SafeCheck.api('/reports', {
                method: 'POST',
                headers: token ? { Authorization: 'Bearer ' + token } : {},
                body: JSON.stringify({
                    scamType: $('#targetType').val(),
                    suspectValue: $('#targetValue').val(),
                    description: description + '\nNền tảng: ' + $('#targetPlatform').val() + '\nThiệt hại khai báo (VND): ' + $('#damageAmount').val(),
                    anonymous: $('#isAnonymous').is(':checked'),
                    images
                })
            });
            $('#reportCode').text('#SC-' + result.data.id);
            $('#reportForm').slideUp();
            $('.step-indicator').slideUp();
            $('#successAlert').removeClass('d-none');
        } catch (error) {
            feedback.text(error.message).removeClass('d-none');
        } finally {
            button.prop('disabled', false);
        }
    });
});
