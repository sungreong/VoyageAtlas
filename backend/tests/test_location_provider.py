import unittest
from unittest.mock import Mock, patch

from utils import geocoder, media_analyzer
from utils.location_provider import Address, LocationProvider, NominatimProvider


class LocationTests(unittest.TestCase):
    def setUp(self):
        self.provider = Mock(spec=LocationProvider)

    def test_local_before_external(self):
        self.assertEqual(geocoder.geocode_city("서울", provider=self.provider), (37.5665, 126.978))
        self.provider.search.assert_not_called()
        self.provider.search.return_value = (0, 1)
        self.assertEqual(geocoder.geocode_city("New stop", provider=self.provider), (0, 1))

    def test_map_and_media_have_distinct_fallbacks(self):
        self.provider.reverse.side_effect = TimeoutError()
        point = geocoder.reverse_geocode_coords(0, 0, provider=self.provider)
        self.assertEqual(point["source"], "nearest_known")
        self.assertEqual((point["lat"], point["lng"]), (0, 0))
        self.assertEqual(media_analyzer.reverse_geocode(0, 0, provider=self.provider), (None, None))

    def test_photo_on_zero_meridian(self):
        self.provider.reverse.return_value = Address(city="Greenwich", country="UK")
        with patch.object(media_analyzer, "extract_image_metadata", return_value={"lat": 51.48, "lng": 0}):
            result = media_analyzer.analyze_media("example.jpg", provider=self.provider)
        self.assertEqual(result["city"], "Greenwich")
        self.provider.reverse.assert_called_once_with(51.48, 0, language="en", locality=False)

    def test_invalid_coords_never_go_to_network(self):
        with self.assertRaises(ValueError):
            geocoder.reverse_geocode_coords(91, 0, provider=self.provider)
        self.provider.reverse.assert_not_called()

    @patch("utils.location_provider.requests.get")
    def test_nominatim_mapping(self, get):
        get.return_value.json.return_value = {"address": {"town": "A", "state": "B", "country": "C"}}
        point = geocoder.reverse_geocode_coords(12, 34, provider=NominatimProvider())
        self.assertEqual(point["name"], "A, B, C")
        self.assertEqual(get.call_args.kwargs["params"]["lon"], 34)
        self.assertEqual(get.call_args.kwargs["params"]["zoom"], 10)

    @patch("utils.location_provider.requests.get")
    def test_photo_county_alone_does_not_create_an_extra_city(self, get):
        get.return_value.json.return_value = {"address": {"county": "A", "country": "B"}}
        result = media_analyzer.reverse_geocode(12, 34, provider=NominatimProvider())
        self.assertEqual(result, (None, "B"))
