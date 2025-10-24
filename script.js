// Определяем константы
// 6 знаков после запятой
const PRECISION = 6n; 
// 10 в степени 6
const PRECISION_FACTOR = 10n ** PRECISION; 
// Максимальное значение (1 000 000 000 000 * 10^6)
const MAX_VALUE = 1000000000000000000n;
const MIN_VALUE = -MAX_VALUE;

/**
 * Парсит строку в BigInt с фиксированной запятой (6 знаков).
 * @param {string} inputStr - Входная строка (напр., "123,45" или "-10.1234567")
 * @returns {BigInt | null} - BigInt представление (напр., 123450000n) или null при ошибке.
 */
function parseToFixedPoint(inputStr) {
    let str = inputStr.trim();
    if (str === "") return 0n; // Пустая строка - это ноль

    // 1. Нормализация разделителя (требование)
    str = str.replace(',', '.');

    // 2. Проверка на недопустимые символы (кроме цифр, '-', '.')
    // Разрешаем только один '-' в начале и одну '.'
    if (!/^-?\d*(\.\d*)?$/.test(str) || str === '-' || str === '.') {
        return null; // Некорректный формат
    }

    const isNegative = str.startsWith('-');
    if (isNegative) {
        str = str.substring(1); // Убираем знак
    }

    let integerPart = '0';
    let fractionalPart = '0';

    const parts = str.split('.');
    if (parts.length > 0) {
        integerPart = parts[0] || '0';
    }
    if (parts.length > 1) {
        fractionalPart = parts[1] || '0';
    }

    // 3. Обработка дробной части (6 знаков)
    // "123" -> "123000000"
    // "123456789" -> "123456" (обрезаем лишнее)
    fractionalPart = fractionalPart.padEnd(Number(PRECISION), '0').substring(0, Number(PRECISION));

    try {
        // Склеиваем целую часть и дробную в одно BigInt
        const integerBigInt = BigInt(integerPart) * PRECISION_FACTOR;
        const fractionalBigInt = BigInt(fractionalPart);

        let result = integerBigInt + fractionalBigInt;
        
        return isNegative ? -result : result;

    } catch (e) {
        return null; // Ошибка, если число слишком большое (e.g., "1e1000")
    }
}

/**
 * Форматирует BigInt (с 6 знаками) обратно в строку.
 * @param {BigInt} bigIntValue - (напр., 123450000n)
 * @returns {string} - (напр., "123.450000")
 */
function formatFromFixedPoint(bigIntValue) {
    const isNegative = bigIntValue < 0n;
    let absStr = (isNegative ? -bigIntValue : bigIntValue).toString();

    // Дополняем нулями слева, если число < 1 (e.g., 123 -> "0000123")
    absStr = absStr.padStart(Number(PRECISION) + 1, '0');

    const integerPart = absStr.slice(0, -Number(PRECISION));
    const fractionalPart = absStr.slice(-Number(PRECISION));

    return (isNegative ? '-' : '') + integerPart + '.' + fractionalPart;
}

// === ОБРАБОТЧИКИ СОБЫТИЙ ===

document.getElementById('calculate-btn').addEventListener('click', () => {
    const num1Input = document.getElementById('num1').value;
    const num2Input = document.getElementById('num2').value;
    const operation = document.querySelector('input[name="operation"]:checked').value;
    const resultOutput = document.getElementById('result-output');
    
    resultOutput.classList.remove('error');

    // 1. Парсинг
    const val1 = parseToFixedPoint(num1Input);
    const val2 = parseToFixedPoint(num2Input);

    if (val1 === null || val2 === null) {
        resultOutput.textContent = 'Ошибка: Некорректный формат числа.';
        resultOutput.classList.add('error');
        return;
    }
    
    // 2. Вычисление
    let result;
    if (operation === 'add') {
        result = val1 + val2;
    } else {
        result = val1 - val2;
    }

    // 3. Проверка на переполнение (требование)
    if (result > MAX_VALUE || result < MIN_VALUE) {
        resultOutput.textContent = 'Ошибка: Переполнение диапазона.';
        resultOutput.classList.add('error');
    } else {
        // 4. Форматирование и вывод
        resultOutput.textContent = formatFromFixedPoint(result);
    }
    
    // Поля ввода не очищаются (требование)
});