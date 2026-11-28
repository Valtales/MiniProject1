// One entry per filter drop-down. "numeric" decides whether the options sort as numbers or text.
const FILTERS = [
    { field: "department", selectId: "department-filter", numeric: false },
    { field: "level", selectId: "level-filter", numeric: true },
    { field: "credits", selectId: "credits-filter", numeric: true },
    { field: "instructor", selectId: "instructor-filter", numeric: false }
];

// Option value for "All", meaning don't filter on this one
const ALL_OPTION = "";

// Option value for the "Not listed" choice. Picked to be unusual so it won't match a real name.
const MISSING_OPTION = "__missing__";

// Matches each Sort By option to the compare function sort() should use
// "none" isn't listed since it just keeps the original file order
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

// Every course from the last file that loaded, in the same order as the file
let allCourses = [];

// The course whose details are showing (null until one gets clicked)
let selectedCourse = null;

setUpEventListeners();

function setUpEventListeners() {
    fileInput.addEventListener("change", handleFileSelected);
    sortSelect.addEventListener("change", renderCourseList);

    // Changing any filter redraws the list right away
    FILTERS.forEach((filter) => {
        document.getElementById(filter.selectId).addEventListener("change", renderCourseList);
    });
}

// Loading the file

// event: the "change" event from the file input
function handleFileSelected(event) {
    const file = event.target.files[0];

    // No file if the user cancelled the picker
    if (!file) {
        return;
    }

    // FileReader is async, so the courses get loaded once the "load" event fires
    const reader = new FileReader();
    reader.addEventListener("load", () => loadCoursesFromText(reader.result));
    reader.addEventListener("error", () => {
        clearCourses();
        showError("Couldn't read that file. Please try again.");
    });
    reader.readAsText(file);
}

// fileText: the whole file as one string, which might not be valid JSON at all
function loadCoursesFromText(fileText) {
    try {
        const result = parseCourseData(fileText);
        setCourses(result.courses);

        // The file still loads, but let the user know some entries didn't make it in
        if (result.skippedCount > 0) {
            showError(`Skipped ${result.skippedCount} invalid or duplicate ${
                result.skippedCount === 1 ? "entry" : "entries"} in this file.`);
        } else {
            showError("");
        }
    } catch (error) {
        // The messages thrown in parseCourseData are already written for the user
        clearCourses();
        showError(error.message);
    }
}

// fileText: should be a JSON array of course objects, like courses.json
// Throws if the whole file is unusable. Bad entries on their own just get skipped.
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

// courses: an array of Course objects that may contain exact duplicates
// Only removes exact copies. Courses that share an ID but differ in other fields are kept.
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

// courses: the cleaned, de-duplicated array from parseCourseData
function setCourses(courses) {
    allCourses = courses;
    selectedCourse = null;
    populateFilterOptions();
    sortSelect.value = "none";
    setControlsEnabled(true);
    renderCourseList();
    renderCourseDetails();
}

// Clears out the old file's data when a new one fails to load,
// so the error isn't shown next to courses from a different file
function clearCourses() {
    allCourses = [];
    selectedCourse = null;
    populateFilterOptions();
    sortSelect.value = "none";
    setControlsEnabled(false);
    courseList.replaceChildren();
    renderCourseDetails();
}

// message: the text to show, or "" to hide the message
function showError(message) {
    errorMessage.textContent = message;
}

// The drop-downs stay disabled until a file has loaded
function setControlsEnabled(isEnabled) {
    FILTERS.forEach((filter) => {
        document.getElementById(filter.selectId).disabled = !isEnabled;
    });
    sortSelect.disabled = !isEnabled;
}

// Filters

// Builds the drop-down options from the loaded data instead of hard-coding them
function populateFilterOptions() {
    FILTERS.forEach((filter) => {
        const select = document.getElementById(filter.selectId);
        const fieldValues = allCourses.map((course) => course[filter.field]);

        // The Set removes repeats, then sort so the options are in order
        const uniqueValues = [...new Set(fieldValues.filter((value) => value !== null))];
        uniqueValues.sort(filter.numeric ? (a, b) => a - b : Course.compareText);

        const options = [createOption("All", ALL_OPTION)];
        uniqueValues.forEach((value) => options.push(createOption(String(value), String(value))));

        // Only add "Not listed" when some course is actually missing this field
        if (fieldValues.includes(null)) {
            options.push(createOption(MISSING_TEXT, MISSING_OPTION));
        }

        select.replaceChildren(...options);
    });
}

// text: what the user sees in the drop-down, value: what the code compares against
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

// fieldValue: a cleaned course field, so a string, a number, or null
// Option values are always strings, so the field gets converted the same way before comparing
function toOptionValue(fieldValue) {
    return fieldValue === null ? MISSING_OPTION : String(fieldValue);
}

// selectedFilters: the array from getSelectedFilters()
// A course has to pass every filter that's set. Filters left on "All" always pass.
function courseMatchesFilters(course, selectedFilters) {
    return selectedFilters.every((selected) =>
        selected.value === ALL_OPTION || toOptionValue(course[selected.field]) === selected.value
    );
}

// Uses whatever is picked in the drop-downs right now
function getFilteredCourses() {
    const selectedFilters = getSelectedFilters();
    return allCourses.filter((course) => courseMatchesFilters(course, selectedFilters));
}

// Sorting

// courses: a new array from filter(), sortOption: the value from the Sort By drop-down
// Safe to sort in place because filter() already made a copy, so allCourses keeps the file order for "None"
function sortCourses(courses, sortOption) {
    const compare = SORT_COMPARATORS[sortOption];
    if (compare) {
        courses.sort(compare);
    }
    return courses;
}

// Showing courses on the page

// Redraws the list with the current filters and sort applied
function renderCourseList() {
    const visibleCourses = sortCourses(getFilteredCourses(), sortSelect.value);

    if (visibleCourses.length === 0) {
        courseList.replaceChildren(createNoMatchItem());
        return;
    }

    courseList.replaceChildren(...visibleCourses.map(createCourseListItem));
}

// course: the Course object this list item should show
function createCourseListItem(course) {
    const listItem = document.createElement("li");
    listItem.textContent = course.listLabel;

    if (course === selectedCourse) {
        listItem.classList.add("selected");
    }

    listItem.addEventListener("click", () => selectCourse(course));
    return listItem;
}

// Without this, a filter combo with no results would just leave a blank list
function createNoMatchItem() {
    const listItem = document.createElement("li");
    listItem.className = "empty-message";
    listItem.textContent = "No courses match the selected filters.";
    return listItem;
}

// course: the Course object that was just clicked
function selectCourse(course) {
    selectedCourse = course;
    renderCourseDetails();
    renderCourseList(); // redraw so the highlight moves to the clicked course
}

// Shows the heading, one line per field, then the description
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

// label: the field name like "Level", value: the already-formatted text to show
// textContent instead of innerHTML so any HTML in the JSON shows up as plain text
function createDetailParagraph(label, value) {
    const paragraph = document.createElement("p");

    const labelElement = document.createElement("strong");
    labelElement.textContent = `${label}: `;

    paragraph.append(labelElement, value);
    return paragraph;
}
