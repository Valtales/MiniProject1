/*
 * app.js
 * Mini Project 1 - Course Explorer
 * Valenzia Lau (vlau54)
 *
 * Everything that touches the page: reading the uploaded file, building the
 * filter drop-downs, filtering/sorting the list, and showing course details.
 */

// One entry per filter drop-down. "numeric" decides how the options get sorted.
const FILTERS = [
    { field: "department", selectId: "department-filter", numeric: false },
    { field: "level", selectId: "level-filter", numeric: true },
    { field: "credits", selectId: "credits-filter", numeric: true },
    { field: "instructor", selectId: "instructor-filter", numeric: false }
];

// Option value meaning "don't filter on this one"
const ALL_OPTION = "";

// Option value for courses that are missing this field (e.g. no instructor listed).
// Weird on purpose so it can't clash with a real department or instructor name.
const MISSING_OPTION = "__missing__";

// Maps each value in the Sort By drop-down to the comparison function sort() should use.
// "none" isn't in here because it just keeps the order from the file.
const SORT_COMPARATORS = {
    "id-asc": (a, b) => Course.compareById(a, b, 1),
    "id-desc": (a, b) => Course.compareById(a, b, -1),
    "title-asc": (a, b) => Course.compareByTitle(a, b, 1),
    "title-desc": (a, b) => Course.compareByTitle(a, b, -1),
    "semester-asc": (a, b) => Course.compareBySemester(a, b, 1),
    "semester-desc": (a, b) => Course.compareBySemester(a, b, -1)
};

const fileInput = document.getElementById("file-input");
const errorMessage = document.getElementById("error-message");
const sortSelect = document.getElementById("sort-select");
const courseList = document.getElementById("course-list");
const courseDetails = document.getElementById("course-details");

// Every course from the last file that loaded properly, in the order it was in the file
let allCourses = [];

// The course whose details are showing right now (null if nothing's been clicked yet)
let selectedCourse = null;

setUpEventListeners();

function setUpEventListeners() {
    fileInput.addEventListener("change", handleFileSelected);
    sortSelect.addEventListener("change", renderCourseList);

    FILTERS.forEach((filter) => {
        document.getElementById(filter.selectId).addEventListener("change", renderCourseList);
    });
}

// ---------- Loading the file ----------

function handleFileSelected(event) {
    const file = event.target.files[0];

    // Happens if the user opens the file picker and then hits cancel
    if (!file) {
        return;
    }

    const reader = new FileReader();
    reader.addEventListener("load", () => loadCoursesFromText(reader.result));
    reader.addEventListener("error", () => {
        clearCourses();
        showError("Couldn't read that file. Please try again.");
    });
    reader.readAsText(file);
}

function loadCoursesFromText(fileText) {
    try {
        const result = parseCourseData(fileText);
        setCourses(result.courses);

        // The file still loaded, but let the user know some entries didn't make it in
        if (result.skippedCount > 0) {
            showError(`Skipped ${result.skippedCount} invalid or duplicate ${
                result.skippedCount === 1 ? "entry" : "entries"} in this file.`);
        } else {
            showError("");
        }
    } catch (error) {
        // parseCourseData throws errors with messages that are already readable for the user
        clearCourses();
        showError(error.message);
    }
}

// Turns the raw file text into Course objects. Throws an Error with a readable message
// if the file can't be used at all. Bad individual entries just get skipped and counted.
function parseCourseData(fileText) {
    if (fileText.trim() === "") {
        throw new Error("The selected file is empty.");
    }

    let data;
    try {
        data = JSON.parse(fileText);
    } catch (parseError) {
        throw new Error("Invalid JSON file format.");
    }

    if (!Array.isArray(data)) {
        throw new Error("The JSON file should contain a list (array) of course objects.");
    }

    const validEntries = data.filter(Course.isValidRawCourse);
    const uniqueCourses = removeDuplicateCourses(validEntries.map((entry) => new Course(entry)));

    if (uniqueCourses.length === 0) {
        throw new Error("No valid courses were found in this file.");
    }

    return {
        courses: uniqueCourses,
        skippedCount: data.length - uniqueCourses.length
    };
}

// Drops entries that are exact copies of an earlier one (every field identical).
// Courses that only share an ID but differ somewhere else are kept, since they might
// be different offerings and we'd rather not throw away real data.
function removeDuplicateCourses(courses) {
    const seenSignatures = new Set();
    return courses.filter((course) => {
        if (seenSignatures.has(course.signature)) {
            return false;
        }
        seenSignatures.add(course.signature);
        return true;
    });
}

function setCourses(courses) {
    allCourses = courses;
    selectedCourse = null;
    populateFilterOptions();
    sortSelect.value = "none";
    setControlsEnabled(true);
    renderCourseList();
    renderCourseDetails();
}

// Used when a load fails, so old data from a previous file doesn't hang around
// next to an error message and confuse things
function clearCourses() {
    allCourses = [];
    selectedCourse = null;
    populateFilterOptions();
    sortSelect.value = "none";
    setControlsEnabled(false);
    courseList.replaceChildren();
    renderCourseDetails();
}

// Passing an empty string clears the message
function showError(message) {
    errorMessage.textContent = message;
}

// The drop-downs stay disabled until there's actually data to filter or sort
function setControlsEnabled(isEnabled) {
    FILTERS.forEach((filter) => {
        document.getElementById(filter.selectId).disabled = !isEnabled;
    });
    sortSelect.disabled = !isEnabled;
}

// ---------- Filters ----------

// Rebuilds every filter drop-down from whatever values are actually in the loaded data,
// so nothing is hard-coded and a different file gets its own options.
function populateFilterOptions() {
    FILTERS.forEach((filter) => {
        const select = document.getElementById(filter.selectId);
        const fieldValues = allCourses.map((course) => course[filter.field]);

        // A Set throws away the repeats, then we sort the leftovers so the list is easy to scan
        const uniqueValues = [...new Set(fieldValues.filter((value) => value !== null))];
        uniqueValues.sort(filter.numeric ? (a, b) => a - b : Course.compareText);

        const options = [createOption("All", ALL_OPTION)];
        uniqueValues.forEach((value) => options.push(createOption(String(value), String(value))));

        // Only add a "Not listed" choice if at least one course is actually missing this field,
        // otherwise courses like the ones with no instructor could never be filtered for
        if (fieldValues.includes(null)) {
            options.push(createOption(MISSING_TEXT, MISSING_OPTION));
        }

        select.replaceChildren(...options);
    });
}

function createOption(text, value) {
    const option = document.createElement("option");
    option.textContent = text;
    option.value = value;
    return option;
}

// Reads the current choice from each filter drop-down
function getSelectedFilters() {
    return FILTERS.map((filter) => ({
        field: filter.field,
        value: document.getElementById(filter.selectId).value
    }));
}

// Converts a course's field into the same string format the <option> values use,
// so a level of 300 matches the option "300" and a missing value matches MISSING_OPTION
function toOptionValue(fieldValue) {
    return fieldValue === null ? MISSING_OPTION : String(fieldValue);
}

// A course only shows up if it passes every filter that's set (filters left on "All" are skipped)
function courseMatchesFilters(course, selectedFilters) {
    return selectedFilters.every((selected) =>
        selected.value === ALL_OPTION || toOptionValue(course[selected.field]) === selected.value
    );
}

function getFilteredCourses() {
    const selectedFilters = getSelectedFilters();
    return allCourses.filter((course) => courseMatchesFilters(course, selectedFilters));
}

// ---------- Sorting ----------

// filter() already hands back a new array, so sorting it in place won't mess up
// allCourses. That matters because "None" relies on allCourses keeping the file order.
function sortCourses(courses, sortOption) {
    const compare = SORT_COMPARATORS[sortOption];
    if (compare) {
        courses.sort(compare);
    }
    return courses;
}

// ---------- Rendering ----------

function renderCourseList() {
    const visibleCourses = sortCourses(getFilteredCourses(), sortSelect.value);

    if (visibleCourses.length === 0) {
        courseList.replaceChildren(createNoMatchItem());
        return;
    }

    courseList.replaceChildren(...visibleCourses.map(createCourseListItem));
}

function createCourseListItem(course) {
    const listItem = document.createElement("li");
    listItem.textContent = course.listLabel;

    if (course === selectedCourse) {
        listItem.classList.add("selected");
    }

    listItem.addEventListener("click", () => selectCourse(course));
    return listItem;
}

// Without this, picking a filter combo with no results would just leave a blank list
function createNoMatchItem() {
    const listItem = document.createElement("li");
    listItem.className = "empty-message";
    listItem.textContent = "No courses match the selected filters.";
    return listItem;
}

function selectCourse(course) {
    selectedCourse = course;
    renderCourseDetails();
    // Re-render the list so the highlight moves to the course that was just clicked
    renderCourseList();
}

function renderCourseDetails() {
    if (selectedCourse === null) {
        courseDetails.replaceChildren();
        return;
    }

    const heading = document.createElement("h3");
    heading.textContent = selectedCourse.heading;

    const detailParagraphs = selectedCourse.getDetailRows().map((row) =>
        createDetailParagraph(row.label, row.value)
    );

    const description = document.createElement("p");
    description.textContent = selectedCourse.formattedDescription;

    courseDetails.replaceChildren(heading, ...detailParagraphs, description);
}

// Builds one "Label: value" line. Uses textContent rather than innerHTML so any
// HTML that sneaks into the JSON gets shown as plain text instead of running.
function createDetailParagraph(label, value) {
    const paragraph = document.createElement("p");

    const labelElement = document.createElement("strong");
    labelElement.textContent = `${label}: `;

    paragraph.append(labelElement, value);
    return paragraph;
}
