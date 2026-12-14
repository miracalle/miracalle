import json
import unittest
from unittest.mock import patch

from public_catalog import render
from sources import check_entry, crawl, targets


def local(origin, **metadata):
    return {"success": True, "data": {
        "source": "local",
        "markdown": "Consulta los datos y canales de este municipio. " * 7,
        "metadata": {"sourceURL": origin, "url": origin, "statusCode": 200, **metadata},
    }}


class SourceTests(unittest.TestCase):
    def test_aggregates_reproduce_all_client_snapshots(self):
        for path, data in render().items():
            self.assertEqual(json.loads(data), json.loads(path.read_text()),path.name)

    def test_crawl_does_not_replace_original_dates(self):
        ref = targets()["toluca"]
        result = check_entry(ref, local(ref["url"],publishedTime="2026-09-01T00:01:02Z"))
        self.assertEqual(result["published"],"2025-05-12")
        self.assertEqual(result["observedPublishedTime"],"2026-09-01T00:01:02Z")
        self.assertEqual(result["publisher"],ref["publisher"])
        self.assertNotIn("markdown",result)
        self.assertEqual(len(result["sha256"]),64)

    def test_requires_local_content_from_the_verified_url(self):
        ref = targets()["suac"]
        url = ref["url"]
        empty = local(url)
        empty["data"]["markdown"] = ""
        remote = local(url)
        remote["data"]["source"] = "cloud"
        for entry in [{},remote,empty,local(url,statusCode=403),local(url,statusCode=500),
                      local(url,url="https://example.org/"),local(url,sourceURL="https://example.org/")]:
            self.assertNotIn("sha256",check_entry(ref,entry))
        redirected = check_entry(ref, local(url,url="https://311locatel.cdmx.gob.mx/"))
        self.assertEqual(redirected["result"],"read")
        self.assertEqual(redirected["url"],url)

    @patch("sources.fetch")
    def test_no_browser_retry_on_denial(self, fetch):
        fetch.return_value = {"tables":{"result":"http-error","http":403}}
        selected = {"tables":targets()["tables"]}
        crawl(selected)
        fetch.assert_called_once_with(selected)


if __name__ == "__main__":
    unittest.main()
