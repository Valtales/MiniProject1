// Terms in the order they happen during a year, used for sorting by semester
const SEMESTER_TERMS = ["Winter", "Spring", "Summer", "Fall"];

// Shown anywhere a course is missing a field
const MISSING_TEXT = "Not listed";

class Course {
    // rawCourse: one object straight from the JSON file, fields can be missing or the wrong type
    // Every field gets cleaned here, so later on a value is either usable or null
    constructor(rawCourse) {
        this._id = Course.cleanText(rawCourse.id);
        this._title = Course.cleanText(rawCourse.title);
        this._department = Course.cleanText(rawCourse.department);
        this._level = Course.cleanNumber(rawCourse.level);
        this._credits = Course.cleanNumber(rawCourse.credits);
        this._instructor = Course.cleanText(rawCourse.instructor);
        this._description = Course.cleanText(rawCourse.description);
        this._semester = Course.cleanText(rawCourse.semester);

        // Worked out once here so sorting doesn't re-parse the semester on every comparison
        this._semesterSortKey = Course.getSemesterSortKey(this._semester);
    }

    // Getters (each one returns null if that field was missing)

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

    // Bigger number = later semester, null if the semester is missing or invalid
    get semesterSortKey() {
        return this._semesterSortKey;
    }

    // Text shown in the course list, uses "(No ID)" if the ID is missing
    get listLabel() {
        const idText = this._id === null ? "(No ID)" : this._id;
        return this._title === null ? idText : `${idText} - ${this._title}`;
    }

    // Heading for the details panel, falls back to the title if there's no ID
    get heading() {
        return this._id === null ? this._title : this._id;
    }

    // All the fields joined into one string, so two courses with the same signature are exact duplicates
    get signature() {
        return JSON.stringify([
            this._id, this._title, this._department, this._level,
            this._credits, this._instructor, this._description, this._semester
        ]);
    }

    // Label/value pairs for the details panel, in the order they're shown
    // Missing values come out as "Not listed" so every course shows the same lines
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

    // value: an already-cleaned field, so a string, a number, or null
    static formatValue(value) {
        return value === null ? MISSING_TEXT : String(value);
    }

    // The compare functions below take two Course objects and a direction (1 or -1)
    // and follow the usual sort() rules: negative = first goes before second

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

    // firstValue/secondValue: the two values being compared, either can be null
    // compareValues: how to compare them when neither is missing
    // Missing values get handled before direction is applied so they stay at the bottom either way
    static compareWithMissingLast(firstValue, secondValue, compareValues, direction) {
        if (firstValue === null || secondValue === null) {
            if (firstValue === secondValue) {
                return 0;
            }
            return firstValue === null ? 1 : -1;
        }
        return direction * compareValues(firstValue, secondValue);
    }

    // first/second: two non-null strings
    // Ignores upper/lower case, and numeric: true so "CS99" comes before "CS101"
    static compareText(first, second) {
        return first.localeCompare(second, undefined, { numeric: true, sensitivity: "base" });
    }

    // value: anything from the JSON (usually a string, but could be a number, null, etc.)
    // Trims strings and treats "" as missing. Numbers are kept as text.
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

    // value: anything from the JSON, expected to be a number like 300 but "300" is accepted too
    // Anything that isn't a real number counts as missing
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

    // semester: a cleaned string like "Fall 2025", or null
    // Turns it into year * 4 + term index, so later semesters always get bigger numbers
    static getSemesterSortKey(semester) {
        if (semester === null) {
            return null;
        }

        // Should split into exactly two parts, the term and the year
        const parts = semester.split(" ");
        if (parts.length !== 2) {
            return null;
        }

        const termIndex = SEMESTER_TERMS.indexOf(parts[0]);
        const yearText = parts[1];

        // Check every character so something like "+202" doesn't pass as a year
        const isFourDigitYear = yearText.length === 4 &&
            yearText.split("").every((character) => character >= "0" && character <= "9");

        if (termIndex === -1 || !isFourDigitYear) {
            return null;
        }

        return Number(yearText) * SEMESTER_TERMS.length + termIndex;
    }

    // rawCourse: one entry from the JSON array, which might not even be an object
    // Skip anything that isn't an object, or that has neither an ID nor a title
    static isValidRawCourse(rawCourse) {
        if (typeof rawCourse !== "object" || rawCourse === null || Array.isArray(rawCourse)) {
            return false;
        }
        return Course.cleanText(rawCourse.id) !== null || Course.cleanText(rawCourse.title) !== null;
    }
}
