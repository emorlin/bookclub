// Snittbetyg (0–5) som tal, eller null om boken saknar betyg.
function averageGrade(book) {
    const { eriksGrade, tomasGrade, mathiasGrade } = book?.fields ?? {};
    const grades = [eriksGrade, tomasGrade, mathiasGrade].filter((g) => typeof g === "number");
    if (grades.length === 0) return null;
    return grades.reduce((acc, val) => acc + val, 0) / grades.length;
}

export function getAverageRating(book) {
    if (!book) return null;
    if (book.fields?.dnf) return "0.00";
    const avg = averageGrade(book);
    return avg === null ? null : avg.toFixed(2);
}

export function getAllHighestRatedBooks(books) {
    return books.filter((book) => averageGrade(book) === 5);
}

export function getAllLowestRatedBooks(books) {
    return books.filter((book) => {
        const avg = averageGrade(book);
        return avg !== null && avg <= 2;
    });
}

// Returnerar boken med flest/färst sidor utan att sortera om (mutera) listan.
function pickByPages(books, isBetter) {
    let best;
    for (const book of books) {
        const pages = book?.fields?.pages;
        if (typeof pages !== "number") continue;
        if (!best || isBetter(pages, best.fields.pages)) best = book;
    }
    return best;
}

export function getLongestBook(books) {
    return pickByPages(books, (a, b) => a > b);
}

export function getShortestBook(books) {
    return pickByPages(books, (a, b) => a < b);
}
