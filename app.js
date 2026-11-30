// Each filter uses its field name to build options. Numeric options sort by value.
const FILTERS = [
    { field: "department", selectId: "department-filter", numeric: false },
    { field: "level", selectId: "level-filter", numeric: true },
    { field: "credits", selectId: "credits-filter", numeric: true },
    { field: "instructor", selectId: "instructor-filter", numeric: false }
];

// An empty option value means this filter is set to "All".
const ALL_OPTION = "";

// Reserved option value for courses with a missing field.
const MISSING_OPTION = "__missing__";

// Match each sort option to a comparison function. "None" keeps the file order.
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

// Keep the loaded courses in file order so sorting can be reset.
let allCourses = [];

// The course currently shown in the details panel.
let selectedCourse = null;

setUpEventListeners();

function setUpEventListeners() {
    fileInput.addEventListener("change", handleFileSelected);
    sortSelect.addEventListener("change", renderCourseList);

    // Changing any filter redraws the list immediately.
    FILTERS.forEach((filter) => {
        document.getElementById(filter.selectId).addEventListener("change", renderCourseList);
    });
}

// File loading

// Expects the change event from the file input. Reads the first selected file as text.
function handleFileSelected(event) {
    const file = event.target.files[0];

    // No file is selected if the user cancels the file picker.
    if (!file) {
        return;
    }

    // FileReader finishes later, so parse the text in its load handler.
    const reader = new FileReader();
    reader.addEventListener("load", () => loadCoursesFromText(reader.result));
    reader.addEventListener("error", () => {
        clearCourses();
        showError("Couldn't read that file. Please try again.");
    });
    reader.readAsText(file);
}

// Expects the full file contents as one string, which may not be valid JSON.
function loadCoursesFromText(fileText) {
    try {
        const result = parseCourseData(fileText);
        setCourses(result.courses);

        // Keep the valid courses and warn about entries that were skipped.
        if (result.skippedCount > 0) {
            showError(`Skipped ${result.skippedCount} invalid or duplicate ${
                result.skippedCount === 1 ? "entry" : "entries"} in this file.`);
        } else {
            showError("");
        }
    } catch (error) {
        // Errors thrown by parseCourseData already have user-facing messages.
        clearCourses();
        showError(error.message);
    }
}

// Expects the file text, which should be a JSON array of course objects.
// Parse the array and skip invalid entries and duplicates.
// Throw an error if the file cannot provide any usable courses.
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

// Expects an array of Course objects. Compare all cleaned fields when removing duplicates. A shared ID alone is not enough.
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

// Expects the cleaned, duplicate-free courses. Reset the selection, filters and sort, then show the list.
function setCourses(courses) {
    allCourses = courses;
    selectedCourse = null;
    populateFilterOptions();
    sortSelect.value = "none";
    setControlsEnabled(true);
    renderCourseList();
    renderCourseDetails();
}

// Clear the previous data if loading fails, so it is not shown beside the new error.
function clearCourses() {
    allCourses = [];
    selectedCourse = null;
    populateFilterOptions();
    sortSelect.value = "none";
    setControlsEnabled(false);
    courseList.replaceChildren();
    renderCourseDetails();
}

// Expects the message to show, or an empty string to clear it.
function showError(message) {
    errorMessage.textContent = message;
}

// Keep the filter and sort menus disabled until a file has loaded.
function setControlsEnabled(isEnabled) {
    FILTERS.forEach((filter) => {
        document.getElementById(filter.selectId).disabled = !isEnabled;
    });
    sortSelect.disabled = !isEnabled;
}

// Filtering

// Build each filter menu from the loaded courses.
function populateFilterOptions() {
    FILTERS.forEach((filter) => {
        const select = document.getElementById(filter.selectId);
        const fieldValues = allCourses.map((course) => course[filter.field]);

        // Remove missing values and repeats before sorting the options.
        const uniqueValues = [...new Set(fieldValues.filter((value) => value !== null))];
        uniqueValues.sort(filter.numeric ? (a, b) => a - b : Course.compareText);

        const options = [createOption("All", ALL_OPTION)];
        uniqueValues.forEach((value) => options.push(createOption(String(value), String(value))));

        // Offer "Not listed" only if at least one course is missing this field.
        if (fieldValues.includes(null)) {
            options.push(createOption(MISSING_TEXT, MISSING_OPTION));
        }

        select.replaceChildren(...options);
    });
}

// Expects the text shown in the menu and the value used for comparisons.
function createOption(text, value) {
    const option = document.createElement("option");
    option.textContent = text;
    option.value = value;
    return option;
}

// Read the current value of each filter menu.
function getSelectedFilters() {
    return FILTERS.map((filter) => ({
        field: filter.field,
        value: document.getElementById(filter.selectId).value
    }));
}

// Expects a cleaned field value: a string, a number or null.
// Select values are strings, so convert course values before comparing them.
function toOptionValue(fieldValue) {
    return fieldValue === null ? MISSING_OPTION : String(fieldValue);
}

// Expects a Course object and the array from getSelectedFilters().
// Every active filter must match. A filter set to "All" accepts any value.
function courseMatchesFilters(course, selectedFilters) {
    return selectedFilters.every((selected) =>
        selected.value === ALL_OPTION || toOptionValue(course[selected.field]) === selected.value
    );
}

// Return the courses that match the current filter selections.
function getFilteredCourses() {
    const selectedFilters = getSelectedFilters();
    return allCourses.filter((course) => courseMatchesFilters(course, selectedFilters));
}

// Sorting

// Expects the array from getFilteredCourses() and the selected sort option value.
// filter() returns a new array, so sorting it leaves allCourses in file order.
function sortCourses(courses, sortOption) {
    const compare = SORT_COMPARATORS[sortOption];
    if (compare) {
        courses.sort(compare);
    }
    return courses;
}

// Displaying courses

// Redraw the list with the current filters and sort applied.
function renderCourseList() {
    const visibleCourses = sortCourses(getFilteredCourses(), sortSelect.value);

    if (visibleCourses.length === 0) {
        courseList.replaceChildren(createNoMatchItem());
        return;
    }

    courseList.replaceChildren(...visibleCourses.map(createCourseListItem));
}

// Expects the Course object to show. Clicking the item shows its details.
function createCourseListItem(course) {
    const listItem = document.createElement("li");
    listItem.textContent = course.listLabel;

    if (course === selectedCourse) {
        listItem.classList.add("selected");
    }

    listItem.addEventListener("click", () => selectCourse(course));
    return listItem;
}

// Show a message instead of a blank list when no courses match the filters.
function createNoMatchItem() {
    const listItem = document.createElement("li");
    listItem.className = "empty-message";
    listItem.textContent = "No courses match the selected filters.";
    return listItem;
}

// Expects the Course object that was clicked.
function selectCourse(course) {
    selectedCourse = course;
    renderCourseDetails();
    renderCourseList(); // Move the list highlight to the selected course.
}

// Show the selected course's heading, detail rows and description, or clear the panel.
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

// Expects a field label, such as "Level", and its formatted value.
// Use textContent so text from the JSON is displayed without being treated as HTML.
function createDetailParagraph(label, value) {
    const paragraph = document.createElement("p");

    const labelElement = document.createElement("strong");
    labelElement.textContent = `${label}: `;

    paragraph.append(labelElement, value);
    return paragraph;
}
