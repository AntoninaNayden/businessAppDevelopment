// --- КОНСТАНТЫ (Обновлено для 10 знаков) ---
const PRECISION = 10n; // Новая точность: 10 знаков после запятой
const PRECISION_FACTOR = 10n ** PRECISION;
// Максимальное значение: 1 000 000 000 000.0000000000
const MAX_INT_PART = 1000000000000n;
const MAX_VALUE = MAX_INT_PART * PRECISION_FACTOR;
const MIN_VALUE = -MAX_VALUE;
const HALF_FACTOR = PRECISION_FACTOR / 2n; // 0.5 для округления

// --- ВАЛИДАЦИЯ И ПАРСИНГ ---

/**
 * Проверяет строку на соответствие строгому формату ввода.
 */
function isValidFormat(str) {
    const normalized = str.replace(',', '.');
    // Регулярное выражение для проверки пробелов (триад) и символов
    const regex = /^-?(\d+|\d{1,3}(?: \d{3})*)(?:\.\d+)?$/;
    
    // Проверяем на недопустимые символы, как "0.0-1" или буквы
    if (!regex.test(normalized)) {
        return false;
    }
    // Дополнительная проверка, чтобы отсечь, например, "1." или ".", которые RegExp пропустит.
    const cleanStr = normalized.replace(/\s/g, '');
    return cleanStr.length > 0 && cleanStr !== '-' && cleanStr !== '.';
}

/**
 * Парсит строку в BigInt с фиксированной запятой (10 знаков).
 */
function parseToFixedPoint(inputStr) {
    const str = inputStr.trim();
    if (str === "") return 0n;

    if (!isValidFormat(str)) {
        return null;
    }

    const cleanStr = str.replace(/\s/g, '').replace(',', '.');

    const isNegative = cleanStr.startsWith('-');
    const absStr = isNegative ? cleanStr.substring(1) : cleanStr;

    let [integerPart, fractionalPart = ''] = absStr.split('.');

    // Дополняем или обрезаем дробную часть до PRECISION знаков
    fractionalPart = fractionalPart.padEnd(Number(PRECISION), '0').substring(0, Number(PRECISION));

    try {
        const result = BigInt(integerPart) * PRECISION_FACTOR + BigInt(fractionalPart);
        return isNegative ? -result : result;
    } catch (e) {
        return null;
    }
}

// --- ФОРМАТИРОВАНИЕ ---

/**
 * Округляет BigInt с фиксированной запятой, используя 11-й знак (10n).
 */
function roundBigInt(val, precisionFactor = PRECISION_FACTOR) {
    // Входное значение val имеет (PRECISION + 1) знаков, масштаб - PRECISION_FACTOR * 10n
    const remainder = val % 10n;
    let result = val / 10n;
    
    // Правила математического округления (>= 5 вверх, <= -5 вниз)
    if (remainder >= 5n) {
        result += 1n;
    } else if (remainder <= -5n) {
        result -= 1n;
    }
    return result;
}

/**
 * Форматирует BigInt (10 знаков) для вывода.
 */
function formatResult(bigIntValue) {
    const isNegative = bigIntValue < 0n;
    let absVal = isNegative ? -bigIntValue : bigIntValue;
    
    // Дополняем нулями слева до нужной длины, чтобы гарантировать корректное разделение
    let absStr = absVal.toString().padStart(Number(PRECISION) + 1, '0');
    
    let integerStr = absStr.slice(0, -Number(PRECISION));
    let fractionalStr = absStr.slice(-Number(PRECISION));
    
    // Удаляем незначащие нули в конце дробной части
    fractionalStr = fractionalStr.replace(/0+$/, '');
    
    // Если дробная часть была полностью из нулей, ноль остается, чтобы избежать ".":
    if (fractionalStr.length === 0) {
        fractionalStr = '0'; 
    }

    // Добавляем пробелы в целую часть (1000000 -> 1 000 000)
    integerStr = integerStr.replace(/\B(?=(\d{3})+(?!\d))/g, " ");

    return (isNegative ? '-' : '') + integerStr + '.' + fractionalStr;
}

// --- ПРОМЕЖУТОЧНЫЕ ВЫЧИСЛЕНИЯ И ПРОВЕРКА ПЕРЕПОЛНЕНИЯ ---

/**
 * Выполняет одну арифметическую операцию с округлением до 10 знаков и проверкой переполнения.
 */
function performOperation(val1, op, val2) {
    let result;
    let raw;

    if (op === 'add') {
        result = val1 + val2;
    } else if (op === 'subtract') {
        result = val1 - val2;
    } else if (op === 'multiply') {
        // Умножение: (val1 * val2) / 10^10. Масштабируем до 11 знаков для округления.
        raw = val1 * val2; 
        const intermediate = raw / (PRECISION_FACTOR / 10n); // Оставляем 11 знаков (10 + 1)
        result = roundBigInt(intermediate);
    } else if (op === 'divide') {
        if (val2 === 0n) {
            throw new Error("Деление на ноль невозможно");
        }
        // Деление: A / B. Масштабируем A до 11 знаков для округления.
        raw = val1 * PRECISION_FACTOR * 10n; 
        result = roundBigInt(raw / val2);
    }

    // Проверка на промежуточное переполнение
    if (result > MAX_VALUE || result < MIN_VALUE) {
        throw new Error("Промежуточное переполнение диапазона");
    }

    return result;
}

// --- ФИНАЛЬНОЕ ОКРУГЛЕНИЕ ДО ЦЕЛЫХ ---

/**
 * Округляет до целого по математическим правилам (Half-up, от нуля).
 */
function roundMathematical(val) {
    const isNegative = val < 0n;
    const absVal = isNegative ? -val : val;
    const integerPart = absVal / PRECISION_FACTOR;
    const fractionalPart = absVal % PRECISION_FACTOR;

    if (fractionalPart >= HALF_FACTOR) {
        return isNegative ? -(integerPart + 1n) : (integerPart + 1n);
    }
    return isNegative ? -integerPart : integerPart;
}

/**
 * Округляет до целого по бухгалтерским (банковским) правилам (Nearest Even).
 */
function roundBanking(val) {
    const isNegative = val < 0n;
    const absVal = isNegative ? -val : val;
    const integerPart = absVal / PRECISION_FACTOR;
    const fractionalPart = absVal % PRECISION_FACTOR;
    
    // Если ровно 0.5 (эквидистантно), округляем к ближайшему четному
    if (fractionalPart === HALF_FACTOR) {
        // 0n - четное
        if (integerPart % 2n === 0n) { 
            return isNegative ? -integerPart : integerPart;
        } else {
            // Округляем вверх (к следующему четному)
            return isNegative ? -(integerPart + 1n) : (integerPart + 1n);
        }
    } else if (fractionalPart > HALF_FACTOR) {
        // Стандартное округление вверх
        return isNegative ? -(integerPart + 1n) : (integerPart + 1n);
    } else {
        // Стандартное округление вниз
        return isNegative ? -integerPart : integerPart;
    }
}

/**
 * Округляет до целого усечением (отбрасыванием дробной части).
 */
function roundTruncate(val) {
    // BigInt деление автоматически выполняет усечение (truncation towards zero)
    return val / PRECISION_FACTOR;
}


// --- ОСНОВНОЙ ОБРАБОТЧИК ---

document.getElementById('calculate-btn').addEventListener('click', () => {
    // Получение значений из полей ввода
    const num1Str = document.getElementById('num1').value;
    const num2Str = document.getElementById('num2').value;
    const num3Str = document.getElementById('num3').value;
    const num4Str = document.getElementById('num4').value;
    
    const op1 = document.getElementById('op1').value;
    const op2 = document.getElementById('op2').value;
    const op3 = document.getElementById('op3').value;
    
    const roundingMethod = document.querySelector('input[name="rounding"]:checked').value;
    
    const resultOutputFull = document.getElementById('result-output-full');
    const resultOutputRounded = document.getElementById('result-output-rounded');
    
    // Сброс стилей
    resultOutputFull.classList.remove('error');
    resultOutputRounded.classList.remove('error');

    // 1. Парсинг операндов
    const val1 = parseToFixedPoint(num1Str);
    const val2 = parseToFixedPoint(num2Str);
    const val3 = parseToFixedPoint(num3Str);
    const val4 = parseToFixedPoint(num4Str);

    if (val1 === null || val2 === null || val3 === null || val4 === null) {
        resultOutputFull.textContent = 'Ошибка: Некорректный формат числа (проверьте пробелы, запятые и символы).';
        resultOutputRounded.textContent = '---';
        resultOutputFull.classList.add('error');
        return;
    }

    let finalResult;
    try {
        // 2. Шаг 1: Приоритетное вычисление (Num2 Op2 Num3)
        // Всегда в скобках.
        const r23 = performOperation(val2, op2, val3);
        
        // 3. Шаг 2: Вычисление последовательности Num1 Op1 R23 Op3 Num4
        // Здесь применяем стандартный приоритет (*, / перед +, -)
        
        let calculationOrder = [
            { val: val1, op: op1, nextVal: r23 },
            { val: r23, op: op3, nextVal: val4 } // Это будет заменено в следующем шаге
        ];

        let resultA = val1;
        let resultB = r23;
        let opA = op1;
        let opB = op3;
        let numC = val4;
        
        let remainingOp = null;

        // Pass 1: High Precedence (*, /)
        if (opA === 'multiply' || opA === 'divide') {
            resultA = performOperation(val1, opA, r23);
            remainingOp = opB;
            resultB = numC; // C
        } else if (opB === 'multiply' || opB === 'divide') {
            resultB = performOperation(r23, opB, numC);
            remainingOp = opA;
            // resultA уже val1
        } else {
            // Если нет высокого приоритета, идем слева направо
            resultA = performOperation(val1, opA, r23);
            remainingOp = opB;
            resultB = numC;
        }

        // Pass 2: Low Precedence (+, -) or the single remaining operation
        finalResult = performOperation(resultA, remainingOp || opB, resultB);

        // 4. Вывод основного результата (10 знаков)
        resultOutputFull.textContent = formatResult(finalResult);
        
        // 5. Вывод округленного результата (до целых)
        let roundedValue;
        let roundedMethod;

        switch (roundingMethod) {
            case 'math':
                roundedValue = roundMathematical(finalResult);
                roundedMethod = "Математическое";
                break;
            case 'banking':
                roundedValue = roundBanking(finalResult);
                roundedMethod = "Бухгалтерское";
                break;
            case 'truncate':
                roundedValue = roundTruncate(finalResult);
                roundedMethod = "Усечение";
                break;
            default:
                roundedValue = roundMathematical(finalResult);
                roundedMethod = "Математическое (по умолчанию)";
        }
        
        // Форматируем целое число (уже без дробной части) для вывода
        const formattedRounded = formatResult(roundedValue * PRECISION_FACTOR).split('.')[0];
        resultOutputRounded.textContent = `${roundedMethod} округление: ${formattedRounded}`;


    } catch (err) {
        resultOutputFull.textContent = `Ошибка: ${err.message}`;
        resultOutputRounded.textContent = '---';
        resultOutputFull.classList.add('error');
    }
});
