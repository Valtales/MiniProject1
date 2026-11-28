/*
 * course.js
 * Mini Project 1 - Course Explorer
 * Valenzia Lau (vlau54)
 *
 * Holds the Course class. Each object in the uploaded JSON becomes one Course.
 * All the cleanup for messy data happens in the constructor, so every field ends up
 * as either a usable value or null. That way the rest of the app only ever has to
 * check for null instead of worrying about undefined, "", wrong types, etc.
 */

// The order terms happen in within one calendar year (used for sorting by semester)
const SEMESTER_TERMS = ["Winter", "Spring", "Summer", "Fall"];

// What we show on the page whenever a field is missing
const MISSING_TEXT = "Not listed";

class Course {
    constructor(rawCourse) {
        this._id = Course.cleanText(rawCourse.id);
        this._title = Course.cleanText(rawCourse.title);
        this._department = Course.cleanText(rawCourse.department);
        this._level = Course.cleanNumber(rawCourse.level);
        this._credits = Course.cleanNumber(rawCourse.credits);
        this._instructor = Course.cleanText(rawCourse.instructor);
        this._description = Course.cleanText(rawCourse.description);
        this._semester = Course.cleanText(rawCourse.semester);

        // Worked out once here so sorting doesn't have to re-parse the string every comparison
        this._semesterSortKey = Course.getSemesterSortKey(this._semester);
    }

    // ---------- Getters ----------

    get id() {
        return this._id;
    }

    get title() {
        return this._title;
    }

    get department() {
        return this._department;
    }

    get level() {
        return this._level;
    }

    get credits() {
        return this._credits;
    }

    get instructor() {
        return this._instructor;
    }

    get description() {
        return this._description;
    }

    get semester() {
        return this._semester;
    }

    // A number that grows with time (null if the semester is missing or not in the expected format)
    get semesterSortKey() {
        return this._semesterSortKey;
    }

    // Text for the clickable entry in the course list, e.g. "CS101 - Introduction to Computer Science"
    get listLabel() {
        const idText = this._id === null ? "(No ID)" : this._id;
        return this._title === null ? idText : `${idText} - ${this._title}`;
    }

    // Heading for the details panel. Falls back to the title if a course has no ID.
    get heading() {
        return this._id === null ? this._title : this._id;
    }

    // A string built from every field. Two entries with the same signature are exact duplicates.
    get signature() {
        return JSON.stringify([
            this._id, this._title, this._department, this._level,
            this._credits, this._instructor, this._description, this._semester
        ]);
    }

    // ---------- Display helpers ----------

    // The label/value pairs shown in the details panel, in display order.
    // Missing values come out as "Not listed" so every course shows the same set of lines.
    getDetailRows() {
        return [
            { label: "Title", value: Course.formatValue(this._title) },
            { label: "Department", value: Course.formatValue(this._department) },
            { label: "Level", value: Course.formatValue(this._level) },
            { label: "Credits", value: Course.formatValue(this._credits) },
            { label: "Instructor", value: Course.formatValue(this._instructor) },
            { label: "Semester", value: Course.formatValue(this._semester) }
        ];
    }

    get formattedDescription() {
        return this._description === null ? "No description available." : this._description;
    }

    // Turns any field value into something printable
    static formatValue(value) {
        return value === null ? MISSING_TEXT : String(value);
    }

    // ---------- Comparisons used by sort() ----------

    static compareById(first, second, direction) {
        return Course.compareWithMissingLast(first.id, second.id, Course.compareText, direction);
    }

    static compareByTitle(first, second, direction) {
        return Course.compareWithMissingLast(first.title, second.title, Course.compareText, direction);
    }

    static compareBySemester(first, second, direction) {
        return Course.compareWithMissingLast(
            first.semesterSortKey,
            second.semesterSortKey,
            (a, b) => a - b,
            direction
        );
    }

    // direction is 1 for ascending and -1 for descending.
    // Missing values are handled before the direction gets applied on purpose, so they
    // stay at the bottom of the list whichever way you sort.
    static compareWithMissingLast(firstValue, secondValue, compareValues, direction) {
        if (firstValue === null || secondValue === null) {
            if (firstValue === secondValue) {
                return 0;
            }
            return firstValue === null ? 1 : -1;
        }
        return direction * compareValues(firstValue, secondValue);
    }

    // Case-insensitive, and numeric: true makes "CS99" come before "CS101" like a person would expect
    static compareText(first, second) {
        return first.localeCompare(second, undefined, { numeric: true, sensitivity: "base" });
    }

    // ---------- Cleaning raw JSON values ----------

    // Strings get trimmed (and "" counts as missing). A number like 101 for an ID is fine,
    // we just store it as "101". Anything else (null, objects, true...) is treated as missing.
    static cleanText(value) {
        if (typeof value === "number" && Number.isFinite(value)) {
            return String(value);
        }
        if (typeof value !== "string") {
            return null;
        }
        const trimmed = value.trim();
        return trimmed === "" ? null : trimmed;
    }

    // Accepts 300 or "300". Things like "abc", "", true or null become missing.
    static cleanNumber(value) {
        if (typeof value === "number") {
            return Number.isFinite(value) ? value : null;
        }
        if (typeof value === "string" && value.trim() !== "") {
            const parsed = Number(value);
            return Number.isFinite(parsed) ? parsed : null;
        }
        return null;
    }

    // Converts "Fall 2025" into one number so semesters can be compared with plain subtraction.
    // year * 4 + term position means Fall 2025 (8103) < Winter 2026 (8104), which is the real order.
    // Returns null for anything that isn't exactly "<Term> <4-digit year>".
    static getSemesterSortKey(semester) {
        if (semester === null) {
            return null;
        }

        const parts = semester.split(" ");
        if (parts.length !== 2) {
            return null;
        }

        const termIndex = SEMESTER_TERMS.indexOf(parts[0]);
        const yearText = parts[1];

        // Checking each character so things like "+202" or "20.5" don't sneak through as a year
        const isFourDigitYear = yearText.length === 4 &&
            yearText.split("").every((character) => character >= "0" && character <= "9");

        if (termIndex === -1 || !isFourDigitYear) {
            return null;
        }

        return Number(yearText) * SEMESTER_TERMS.length + termIndex;
    }

    // Checks that a raw JSON entry is worth turning into a Course. It has to be a plain object,
    // and it needs at least an ID or a title, otherwise there's nothing to show in the list.
    static isValidRawCourse(rawCourse) {
        if (typeof rawCourse !== "object" || rawCourse === null || Array.isArray(rawCourse)) {
            return false;
        }
        return Course.cleanText(rawCourse.id) !== null || Course.cleanText(rawCourse.title) !== null;
    }
}
