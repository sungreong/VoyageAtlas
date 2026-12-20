"""Replace the provider here without changing trip or media handlers."""
from dataclasses import dataclass
from typing import Protocol

import requests


@dataclass(frozen=True)
class Address:
    city: str | None = None
    region: str | None = None
    country: str | None = None
    country_code: str | None = None
    display_name: str | None = None


class LocationProvider(Protocol):
    def search(self, query: str) -> tuple[float, float] | None: ...
    def reverse(self, lat: float, lng: float, *, language: str, locality: bool) -> Address: ...


def get_address_city_name(address: dict) -> str | None:
    if not address:
        return None

    return (
        address.get("city")
        or address.get("town")
        or address.get("village")
        or address.get("municipality")
        or address.get("county")
        or address.get("suburb")
        or address.get("island")
    )


def get_address_region_name(address: dict) -> str | None:
    if not address:
        return None

    return (
        address.get("state")
        or address.get("province")
        or address.get("region")
        or address.get("county")
        or address.get("state_district")
    )


class NominatimProvider:
    def _request(self, operation, **params):
        response = requests.get(
            f"https://nominatim.openstreetmap.org/{operation}",
            params=params,
            headers={"User-Agent": "VoyageAtlas-PoC"},
            timeout=6,
        )
        response.raise_for_status()
        return response.json()

    def search(self, query):
        matches = self._request("search", q=query, format="json", limit=1)
        if not matches:
            return None
        lat, lng = float(matches[0]["lat"]), float(matches[0]["lon"])
        if not (-90 <= lat <= 90 and -180 <= lng <= 180):
            raise ValueError("Invalid coordinates from provider")
        return lat, lng

    def reverse(self, lat, lng, *, language, locality):
        params = {"accept-language": language}
        if locality:
            params["zoom"] = 10
        result = self._request("reverse", lat=lat, lon=lng, format="jsonv2",
                               addressdetails=1, **params)
        address = result.get("address") or {}
        # A photo city can create a new event. Keep broad regions out of it.
        city = get_address_city_name(address) if locality else (
            address.get("city") or address.get("town")
            or address.get("village") or address.get("suburb")
        )
        return Address(
            city=city,
            region=get_address_region_name(address),
            country=address.get("country"),
            country_code=address.get("country_code"),
            display_name=result.get("display_name"),
        )


default_provider: LocationProvider = NominatimProvider()
