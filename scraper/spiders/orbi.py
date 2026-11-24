import scrapy


class OrbiSpider(scrapy.Spider):
    """Scrapes orbi.io student events for Linköping University (also covers Norrköping campus)"""

    name = "orbi"
    # -KqgTRAYh2diOyp5pUPg = Linköping University school ID
    start_urls = ["https://orbi.io/events?school=-KqgTRAYh2diOyp5pUPg"]

    def parse(self, response):
        for event in response.css('a[href^="/events/"]'):
            url = response.urljoin(event.attrib["href"])
            paragraphs = event.css("p")
            location = paragraphs[-1].css("span:first-child::text").get("").strip() if paragraphs else ""

            item = {
                "source": "orbi",
                "title": event.css("h3::text").get("").strip(),
                "url": url,
                "date": event.css("time::attr(datetime)").get(""),
                "tags": [],
                "summary": "",
                "location": location,
            }
            yield response.follow(url, callback=self.parse_detail, cb_kwargs={"item": item})

    def parse_detail(self, response, item):
        summary = response.css("section div span::text").get("").strip()
        item["summary"] = summary
        yield item
