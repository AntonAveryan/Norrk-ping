import scrapy


class NkpgSpider(scrapy.Spider):
    """Scrapes visit.norrkoping.se/se-och-gora/evenemangskalender"""

    name = "nkpg"
    base_url = "https://visit.norrkoping.se/se-och-gora/evenemangskalender"

    async def start(self):
        yield scrapy.Request(f"{self.base_url}?query=&page=1", cb_kwargs={"page": 1})

    def parse(self, response, page):
        events = response.css("a.vn-search__hit-link")
        for event in events:
            url = response.urljoin(event.attrib["href"])
            item = {
                "source": "nkpg",
                "title": event.attrib["title"],
                "url": url,
                "date": event.css("div.vn-search__hit-image-event-date::text").get("").strip(),
                "tags": event.css("div.vn-search__hit-categories::text").getall()[-1].strip().split(", ")
                if event.css("div.vn-search__hit-categories::text").getall() else [],
            }
            yield response.follow(url, callback=self.parse_detail, cb_kwargs={"item": item})

        if events:
            yield scrapy.Request(
                f"{self.base_url}?query=&page={page + 1}",
                callback=self.parse,
                cb_kwargs={"page": page + 1},
            )

    def parse_detail(self, response, item):
        summary = response.css("p.vn-ingress::text").get("").strip()
        location = None
        for box in response.css("div.vn-object-page__information-box-metadata-item"):
            title = " ".join(box.css("div.vn-object-page__information-box-metadata-item-title ::text").getall()).strip()
            if title == "Adress":
                location = " ".join(
                    t.strip()
                    for t in box.css("div.vn-object-page__information-box-metadata-item-value ::text").getall()
                    if t.strip()
                ) or None
                break
        item["summary"] = summary
        item["location"] = location
        yield item
