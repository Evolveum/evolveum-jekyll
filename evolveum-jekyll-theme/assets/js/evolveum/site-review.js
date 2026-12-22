---
---
(function() {
    const yesThumb = document.getElementById("yesSiteReviewThumb");
    const noThumb = document.getElementById("noSiteReviewThumb");
    const thanks = document.querySelector(".thanksFeedback");
    const report = document.getElementById("docs-report");
    const reportSend = document.getElementById("docs-report-send");

    function postJson(url, body, headers) {
        return fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...headers },
            body: JSON.stringify(body),
        }).then(function(response) {
            if (!response.ok) {
                console.log(response);
            }
            return response;
        }).catch(function(error) {
            console.log(error);
        });
    }

    function documentSize() {
        return {
            width: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
            height: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)
        };
    }

    function syncFeedback() {
        const yesOn = Boolean(yesThumb && yesThumb.classList.contains("on"));
        const noOn = Boolean(noThumb && noThumb.classList.contains("on"));
        if (yesThumb) yesThumb.setAttribute("aria-pressed", yesOn ? "true" : "false");
        if (noThumb) noThumb.setAttribute("aria-pressed", noOn ? "true" : "false");
        if (thanks) thanks.textContent = yesOn || noOn ? "Thanks for your feedback" : "";
    }

    function sendLike(modify) {
        let url = window.location.href
        let id = url.replace("https://{{ site.environment.docsUrl }}", "").replace(/\//g, "") + "title"

        let queryDocsLikes = {
            "id": id,
            "like": modify
        }

        const headers = {};
        {% if site.environment.name contains "guide" %}
        headers['X-API-Key'] = {{ site.environment.guideKey | jsonify }};
        {% endif %}
        postJson("https://{{ site.environment.searchUrl }}/api/v1/likes/{% if site.environment.name contains "docs" %}docs{% else %}guide{% endif %}", queryDocsLikes, headers);
    }

    if (yesThumb) yesThumb.addEventListener("click", function() {
        this.classList.toggle('on');
        if (noThumb && noThumb.classList.contains("on")) {
            noThumb.classList.toggle('on');
        } else if (thanks) {
            thanks.classList.toggle('on');
        }
        if (this.classList.contains("on")) {
            sendLike(true);
        } else {
            sendLike(false)
        }
        syncFeedback();
    });

    document.addEventListener("click", function(event) {
        if (report && event.target.closest("[data-ev-report]")) {
            report.showModal();
        }
    });

    if (noThumb) noThumb.addEventListener("click", function() {
        this.classList.toggle('on');
        if (yesThumb && yesThumb.classList.contains("on")) {
            yesThumb.classList.toggle('on');
            sendLike(false);
        } else if (thanks) {
            thanks.classList.toggle('on');
        }
        if (this.classList.contains("on")) {
            sendLike(false);
        } else {
            sendLike(true);
        }
        if (report && (this.classList.contains("on") || !yesThumb)) {
            report.showModal();
        }
        syncFeedback();
    });

    if (report) report.addEventListener("close", function() {
        this.querySelector("form").reset();
    });

    if (reportSend) reportSend.addEventListener("click", function() {
        const detailsField = document.getElementById("docs-report-details");
        const typeField = document.getElementById("docs-report-type");
        let details = detailsField ? detailsField.value : undefined
        if (details == undefined || details == "") {
            details = "No details provided"
        }

        const size = documentSize();
        let reportdocsQuery = {
            category: (typeField && typeField.value) || "Not defined",
            details: details,
            width: size.width,
            height: size.height
        }
        postJson("https://{{ site.environment.docsUrl }}/webhooks/report/docs", reportdocsQuery, {});
        report.close();
    });
})();
