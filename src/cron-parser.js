#!/usr/bin/env node

//the aboveline is for executing the js file directly executable from cli

/**
 * Cron Expression Parser CLI
 * Usage:
 * node cron-parser.js "* /15 0 1,15 * 1-5 /usr/bin/find"
 */


// Configuration for the valid ranges for each standard cron field.
const CRON_FIELD_CONFIGS = {
    minute: { min: 0, max: 59, label: 'minute' },
    hour: { min: 0, max: 23, label: 'hour' },
    dayOfMonth: { min: 1, max: 31, label: 'day of month' },
    month: { min: 1, max: 12, label: 'month' },
    dayOfWeek: { min: 0, max: 6, label: 'day of week' } // 0 = Sunday
};

function parseCronExpression(cronExpression) {
    // Split by one or more whitespace characters
    const tokens = cronExpression.trim().split(/\s+/);

    if (tokens.length < 6) {
        throw new Error('Invalid format: Expected 5 cron fields followed by a command');
    }

    const [minuteExpr, hourExpr, domExpr, monthExpr, dowExpr, ...commandTokens] = tokens;

    // remaining tokens are part of the command
    const command = commandTokens.join(' ');

    return {
        minute: expandCronField(minuteExpr, CRON_FIELD_CONFIGS.minute),
        hour: expandCronField(hourExpr, CRON_FIELD_CONFIGS.hour),
        dayOfMonth: expandCronField(domExpr, CRON_FIELD_CONFIGS.dayOfMonth),
        month: expandCronField(monthExpr, CRON_FIELD_CONFIGS.month),
        dayOfWeek: expandCronField(dowExpr, CRON_FIELD_CONFIGS.dayOfWeek),
        command: command
    };
}


function expandCronField(expression, config) {
    // Using a Set to automatically handle duplicate values
    const allValues = new Set();
    const segments = expression.split(',');

    for (const segment of segments) {
        // Parse each segment (e.g., "1", "5", "10-15/2") individually
        const values = parseSegment(segment.trim(), config);
        // Add the resulting values to the Set
        values.forEach(val => allValues.add(val));
    }

    // Convert the Set back to an array and sort it numerically
    return Array.from(allValues).sort((a, b) => a - b);
}

// function to validate and convert a string to an integer.
function convertToInt(value, fieldName) {
    const parsed = parseInt(value, 10); // 10 to force base-10 decimal
    if (isNaN(parsed) || !Number.isInteger(parsed)) {
        throw new Error(`Invalid integer value "${value}" in ${fieldName}`);
    }
    return parsed;
}

// function to validate that a value falls within the allowed min/max range.
function validateRange(value, min, max, fieldName) {
    if (value < min || value > max) {
        throw new Error(`Value ${value} is outside valid range [${min}-${max}] for ${fieldName}`);
    }
}


function generateSequence(start, end, step = 1) {
    const sequence = [];
    for (let current = start; current <= end; current += step) {
        sequence.push(current);
    }
    return sequence;
}

//Parses a single cron field segment (e.g., "1-5", "*/10", "3").
//this function handles all cron syntax variations within a single segment.
function parseSegment(segment, config) {
    const { min, max, label } = config;

    // check for step values first (e.g., "*/10" or "1-30/5")
    const [rangeExpression, stepPart] = segment.split('/');
    const stepValue = stepPart ? convertToInt(stepPart, label) : 1;

    // handle wildcard ("*") with an optional step
    if (rangeExpression === '*') {
        return generateSequence(min, max, stepValue);
    }

    // handle range notation ("1-5") with an optional step
    if (rangeExpression.includes('-')) {
        const [startStr, endStr] = rangeExpression.split('-');
        const start = convertToInt(startStr, label);
        const end = convertToInt(endStr, label);

        if (end < start) {
            throw new Error(`Invalid range ${start}-${end} in ${label}: end must be >= start`);
        }

        // Validate that the range values are within the field's allowed bounds
        validateRange(start, min, max, label);
        validateRange(end, min, max, label);
        return generateSequence(start, end, stepValue);
    }

    //handle single value
    const singleValue = convertToInt(rangeExpression, label);
    validateRange(singleValue, min, max, label);

    return [singleValue];
}


function formatOutput(cronData) {
    const LABEL_WIDTH = 14;

    // format output line
    const formatLine = (label, value) => {
        const paddedLabel = label.padEnd(LABEL_WIDTH);
        // Join array values with a space; otherwise, just use the value (for the command)
        const displayValue = Array.isArray(value) ? value.join(' ') : value;
        return `${paddedLabel}${displayValue}`;
    };

    // final output string line by line
    return [
        formatLine(CRON_FIELD_CONFIGS.minute.label, cronData.minute),
        formatLine(CRON_FIELD_CONFIGS.hour.label, cronData.hour),
        formatLine(CRON_FIELD_CONFIGS.dayOfMonth.label, cronData.dayOfMonth),
        formatLine(CRON_FIELD_CONFIGS.month.label, cronData.month),
        formatLine(CRON_FIELD_CONFIGS.dayOfWeek.label, cronData.dayOfWeek),
        formatLine('command', cronData.command)
    ].join('\n');
}


// Main execution entry point
function main() {
    // Get command-line arguments, skipping 'node' and the script path
    const args = process.argv.slice(2);

    // Show example of input if args empty
    if (args.length === 0) {
        console.error('Usage: node src/cron-parser.js "<cron expression + command>"');
        console.error('Example: node src/cron-parser.js "*/15 0 1,15 * 1-5 /usr/bin/find"');
        process.exit(1); // Exit with a non-zero code to indicate failure
    }

    try {
        // Re-join all arguments in case the command has spaces and wasn't quoted
        const inputExpression = args.join(' ');

        // 1. Parse the input string
        const parsedCron = parseCronExpression(inputExpression);

        // 2. Format the parsed data for display
        const output = formatOutput(parsedCron);

        // 3. Print the result to standard output
        console.log(output);

    } catch (error) {
        console.error('Error:', error.message);
        process.exit(1);
    }
}

main();