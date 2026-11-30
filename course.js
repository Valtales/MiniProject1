// Term order within each year for semester sorting.
const SEMESTER_TERMS = ["Winter", "Spring", "Summer", "Fall"];

// Fallback for missing values in the detail rows and filter menus.
const MISSING_TEXT = "Not listed";

class Course {
    // Expects one object from the JSON file. Fields may be missing or have the wrong type.
    // Clean the supported fields once, storing missing or unusable values as null.
    constructor(rawCourse) {
        this._id = Course.cleanText(rawCourse.id);
        this._title = Course.cleanText(rawCourse.title);
        this._department = Course.cleanText(rawCourse.department);
        this._level = Course.cleanNumber(rawCourse.level);
        this._credits = Course.cleanNumber(rawCourse.credits);
        this._instructor = Course.cleanText(rawCourse.instructor);
        this._description = Course.cleanText(rawCourse.description);
        this._semester = Course.cleanText(rawCourse.semester);

        // Calculate the semester key once instead of parsing it during every comparison.
        this._semesterSortKey = Course.getSemesterSortKey(this._semester);
    }

    // These getters return cleaned field values, or null for missing or unusable values.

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

    // Later semesters have larger keys; missing or invalid semesters have a null key.
    get semesterSortKey() {
        return this._semesterSortKey;
    }

    // Text for the course list. Use "(No ID)" if the ID is missing, and show only the ID if the title is missing.
    get listLabel() {
        const idText = this._id === null ? "(No ID)" : this._id;
        return this._title === null ? idText : `${idText} - ${this._title}`;
    }

    // Heading for the details panel. Use the title if the ID is missing.
    get heading() {
        return this._id === null ? this._title : this._id;
    }

    // Use all eight cleaned fields to identify duplicates. Differences removed by cleaning do not count.
    get signature() {
        return JSON.stringify([
            this._id, this._title, this._department, this._level,
            this._credits, this._instructor, this._description, this._semester
        ]);
    }

    // Keep the same detail rows for every course, using "Not listed" for missing values.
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

    // Return the description, or a fallback message if it is missing.
    get formattedDescription() {
        return this._description === null ? "No description available." : this._description;
    }

    // Expects a cleaned field value: a string, a number or null.
    static formatValue(value) {
        return value === null ? MISSING_TEXT : String(value);
    }

    // These compare functions expect two Course objects and a direction.
    // Direction is 1 for ascending and -1 for descending order.
    // As with sort(), a negative result puts the first course before the second.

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

    // Expects two values that may be null, and a function to compare them when neither is null.
    // Handle null before applying direction so missing values stay last in both orders.
    static compareWithMissingLast(firstValue, secondValue, compareValues, direction) {
        if (firstValue === null || secondValue === null) {
            if (firstValue === secondValue) {
                return 0;
            }
            return firstValue === null ? 1 : -1;
        }
        return direction * compareValues(firstValue, secondValue);
    }

    // Expects two non-null strings.
    // Compare text without case or accent differences; numeric parts put "CS99" before "CS101".
    static compareText(first, second) {
        return first.localeCompare(second, undefined, { numeric: true, sensitivity: "base" });
    }

    // Expects any value from the JSON.
    // Trim strings and convert finite numbers to text. Blank strings and other types become null.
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

    // Expects any value from the JSON, usually a number such as 300.
    // Accept finite numbers and nonblank strings that convert to finite numbers.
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

    // Expects a cleaned semester string such as "Fall 2025", or null.
    // Combine the year and term into one sortable number. Return null for an invalid semester.
    static getSemesterSortKey(semester) {
        if (semester === null) {
            return null;
        }

        // A valid semester has exactly two parts: the term and the year.
        const parts = semester.split(" ");
        if (parts.length !== 2) {
            return null;
        }

        const termIndex = SEMESTER_TERMS.indexOf(parts[0]);
        const yearText = parts[1];

        // Require four digits so a value such as "+202" is rejected.
        const isFourDigitYear = yearText.length === 4 &&
            yearText.split("").every((character) => character >= "0" && character <= "9");

        if (termIndex === -1 || !isFourDigitYear) {
            return null;
        }

        return Number(yearText) * SEMESTER_TERMS.length + termIndex;
    }

    // Expects one entry from the JSON array, which may not be an object.
    // Accept non-array objects with at least a usable ID or title.
    static isValidRawCourse(rawCourse) {
        if (typeof rawCourse !== "object" || rawCourse === null || Array.isArray(rawCourse)) {
            return false;
        }
        return Course.cleanText(rawCourse.id) !== null || Course.cleanText(rawCourse.title) !== null;
    }
}
