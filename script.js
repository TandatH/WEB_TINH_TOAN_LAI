// script.js - logic for calculator + lightweight "AI" predictor

function formatNumber(num) {
    return new Intl.NumberFormat('vi-VN').format(Math.round(num));
}

function calculate() {
    const principal = parseFloat(document.getElementById('principal').value) || 0;
    const rate = parseFloat(document.getElementById('rate').value) || 0;
    const time = parseFloat(document.getElementById('time').value) || 0;
    const compoundFreq = parseFloat(document.getElementById('compound-frequency').value) || 1;

    if (principal <= 0 || rate <= 0 || time <= 0) {
        alert('Vui lòng nhập đầy đủ thông tin hợp lệ!');
        return;
    }

    const rateDecimal = rate / 100;

    // Lãi đơn
    const simpleInterest = principal * rateDecimal * time;
    const simpleTotal = principal + simpleInterest;

    // Lãi kép
    const compoundTotal = principal * Math.pow(1 + rateDecimal / compoundFreq, compoundFreq * time);
    const compoundInterest = compoundTotal - principal;

    // Hiển thị
    document.getElementById('simple-principal').textContent = formatNumber(principal) + ' VNĐ';
    document.getElementById('simple-interest').textContent = formatNumber(simpleInterest) + ' VNĐ';
    document.getElementById('simple-total').textContent = formatNumber(simpleTotal) + ' VNĐ';

    document.getElementById('compound-principal').textContent = formatNumber(principal) + ' VNĐ';
    document.getElementById('compound-interest').textContent = formatNumber(compoundInterest) + ' VNĐ';
    document.getElementById('compound-total').textContent = formatNumber(compoundTotal) + ' VNĐ';

    // So sánh
    const difference = compoundTotal - simpleTotal;
    const percentageDiff = ((difference / simpleTotal) * 100);
    
    let comparisonText = `Lãi suất kép mang lại nhiều hơn lãi suất đơn: <strong>${formatNumber(difference)} VNĐ</strong> (${percentageDiff.toFixed(2)}%)`;
    if (difference < 0) {
        comparisonText = `Lãi suất đơn mang lại nhiều hơn lãi suất kép: <strong>${formatNumber(Math.abs(difference))} VNĐ</strong> (${Math.abs(percentageDiff).toFixed(2)}%)`;
    }
    
    document.getElementById('comparison-text').innerHTML = comparisonText;

    // Tạo bảng so sánh theo năm
    createYearlyComparison(principal, rateDecimal, time, compoundFreq);

    // Gọi module AI dự đoán
    const prediction = predictProfitability(principal, rateDecimal, compoundFreq, time);
    displayPrediction(prediction);
}

// Tạo bảng so sánh theo năm (capped 30 năm để tiện xem)
function createYearlyComparison(principal, rate, maxTime, compoundFreq) {
    const tbody = document.getElementById('yearly-tbody');
    tbody.innerHTML = '';

    for (let year = 1; year <= Math.min(maxTime, 30); year++) {
        const simpleTotal = principal * (1 + rate * year);
        const compoundTotal = principal * Math.pow(1 + rate / compoundFreq, compoundFreq * year);
        const difference = compoundTotal - simpleTotal;
        const percentDiff = ((difference / simpleTotal) * 100);

        const row = document.createElement('tr');
        if (year === maxTime) {
            row.classList.add('highlight');
        }

        row.innerHTML = `
            <td><strong>Năm ${year}</strong></td>
            <td>${formatNumber(simpleTotal)} VNĐ</td>
            <td>${formatNumber(compoundTotal)} VNĐ</td>
            <td>${formatNumber(difference)} VNĐ</td>
            <td>${percentDiff.toFixed(2)}%</td>
        `;

        tbody.appendChild(row);
    }
}

/*
 Lightweight "AI" predictor:
 - Mục tiêu: dự đoán "năm bắt đầu có lời" (break-even), gợi ý "Nên làm / Không nên"
 - Cách làm: mô phỏng theo từng năm (với tần suất ghép lãi) đến tối đa 100 năm,
   tìm năm đầu tiên tổng tiền (compound) > tiền gốc (tức có lãi dương).
 - Confidence: dựa trên khoảng nhạy cảm của kết quả khi thay đổi ±0.5% lãi suất
   (nếu kết quả ổn định thì confidence cao).
 - Lưu ý: đây là mô phỏng tham khảo, không thay thế tư vấn chuyên gia, không dùng dữ liệu lịch sử.
*/
function predictProfitability(P, r, n, userTimeYears) {
    const MAX_YEARS = 100;
    let breakEvenYear = null;

    // tìm năm break-even (compound total > principal)
    for (let year = 1; year <= MAX_YEARS; year++) {
        const compoundTotal = P * Math.pow(1 + r / n, n * year);
        if (compoundTotal > P + 0.5) { // cộng epsilon tránh lỗi số học
            breakEvenYear = year;
            break;
        }
    }

    // nếu chưa break-even trong 100 năm -> coi là không khả thi trong ngắn hạn
    if (breakEvenYear === null) {
        // provide large value to indicate rare case
        breakEvenYear = Infinity;
    }

    // Recommendation heuristic:
    // - Nếu breakEvenYear <= userTimeYears => "Nên làm" (bởi vì trong khoảng thời gian đầu tư bạn đã có lời)
    // - Nếu breakEvenYear is Infinity or > userTimeYears*2 => "Không nên"
    // - Nếu gần ranh giới (ví dụ breakEvenYear <= userTimeYears*1.5) => "Cân nhắc"
    let advice = 'Cân nhắc (không rõ ràng)';
    if (breakEvenYear === Infinity) {
        advice = 'Không nên (khó có lãi trong khung thời gian hợp lý)';
    } else if (breakEvenYear <= userTimeYears) {
        advice = 'Nên làm (dự kiến có lời trong thời gian đầu tư)';
    } else if (breakEvenYear <= userTimeYears * 1.5) {
        advice = 'Cân nhắc (được nhưng cần theo dõi lãi suất và chi phí)';
    } else {
        advice = 'Không nên (dự kiến cần nhiều thời gian để có lời)';
    }

    // Tính độ tin cậy: đánh giá độ nhạy với biến động lãi suất ±0.5%
    const delta = 0.005; // 0.5% in decimal
    const beUp = simulateBreakEven(P, r + delta, n, MAX_YEARS);
    const beDown = simulateBreakEven(P, r - delta, n, MAX_YEARS);

    // Nếu kết quả rất nhạy (beUp and beDown khác nhiều) -> confidence thấp
    // Otherwise high.
    let sensitivity = Math.abs(beUp - beDown);
    // Normalize sensitivity to [0,1] where higher sensitivity -> lower confidence
    // cap sensitivity to something reasonable
    sensitivity = Math.min(sensitivity, 100);
    const confidence = Math.max(0.1, 1 - (sensitivity / 100)); // at least 0.1

    // Map to percent
    const confidencePct = Math.round(confidence * 100);

    return {
        breakEvenYear: (breakEvenYear === Infinity) ? null : breakEvenYear,
        advice,
        confidencePct,
        details: {beUp, beDown, sensitivity}
    };
}

function simulateBreakEven(P, r, n, maxYears) {
    for (let year = 1; year <= maxYears; year++) {
        const compoundTotal = P * Math.pow(1 + r / n, n * year);
        if (compoundTotal > P + 0.5) return year;
    }
    return Infinity;
}

function displayPrediction(pred) {
    const beElem = document.getElementById('pred-break-even');
    const adviceElem = document.getElementById('pred-advice');
    const confElem = document.getElementById('pred-confidence');

    if (pred.breakEvenYear === null) {
        beElem.innerHTML = 'Không rõ (không có lãi trong 100 năm mô phỏng)';
    } else {
        beElem.innerHTML = `Khoảng ~ <strong>${pred.breakEvenYear} năm</strong> để bắt đầu có lãi.`;
    }

    adviceElem.innerHTML = `<strong>${pred.advice}</strong>`;
    confElem.innerHTML = `${pred.confidencePct}% (độ tin cậy mô phỏng)`;
}

// Auto-calculate when input đầy đủ
document.getElementById('principal').addEventListener('input', autoCalculate);
document.getElementById('rate').addEventListener('input', autoCalculate);
document.getElementById('time').addEventListener('input', autoCalculate);
document.getElementById('compound-frequency').addEventListener('change', autoCalculate);

function autoCalculate() {
    const principal = document.getElementById('principal').value;
    const rate = document.getElementById('rate').value;
    const time = document.getElementById('time').value;
    
    if (principal && rate && time) {
        calculate();
    }
}

window.onload = function() {
    document.getElementById('principal').value = '100000000';
    document.getElementById('rate').value = '12';
    document.getElementById('time').value = '10';
    // set default frequency to monthly
    document.getElementById('compound-frequency').value = '12';
    calculate();

    document.getElementById('calcBtn').addEventListener('click', calculate);
};
