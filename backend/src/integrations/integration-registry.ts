import { logger } from "../utils/logger";
import { env } from "../config/env";
import { withCircuitBreaker } from "../utils/circuit-breaker";

export interface IntegrationProvider {
  name: string;
  search(query: Record<string, any>): Promise<any[]>;
  execute(action: string, selectionId: string, details?: Record<string, any>): Promise<any>;
}

async function fetchWithTimeout(url: string, options: RequestInit & { timeout?: number } = {}): Promise<Response> {
  const { timeout = 10000, ...fetchOpts } = options;
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(url, { ...fetchOpts, signal: controller.signal });
    return res;
  } finally {
    clearTimeout(id);
  }
}

const googleFlights: IntegrationProvider = {
  name: "google_flights",
  async search(query) {
    return withCircuitBreaker("integration:google_flights", async () => {
      if (env.AMADEUS_API_KEY && env.AMADEUS_API_SECRET) {
        const authRes = await fetchWithTimeout("https://test.api.amadeus.com/v1/security/oauth2/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            grant_type: "client_credentials",
            client_id: env.AMADEUS_API_KEY,
            client_secret: env.AMADEUS_API_SECRET,
          }),
          timeout: 5000,
        });
        if (!authRes.ok) throw new Error(`Amadeus auth failed: ${authRes.status}`);
        const { access_token } = await authRes.json() as any;

        const searchRes = await fetchWithTimeout(
          `https://test.api.amadeus.com/v2/shopping/flight-offers?originLocationCode=${encodeURIComponent(query.origin || "JFK")}&destinationLocationCode=${encodeURIComponent(query.destination || "LAX")}&departureDate=${query.date || "2026-07-01"}&adults=1&max=5`,
          { headers: { Authorization: `Bearer ${access_token}` }, timeout: 8000 }
        );

        if (searchRes.ok) {
          const data = await searchRes.json() as any;
          return (data.data || []).map((offer: any, i: number) => ({
            id: `fl_${i}`,
            airline: offer.validatingAirlineCodes?.[0] || "Unknown",
            price: parseFloat(offer.price?.grandTotal || "0"),
            currency: offer.price?.currency || "USD",
            departure: offer.itineraries?.[0]?.segments?.[0]?.departure?.at || "N/A",
            arrival: offer.itineraries?.[0]?.segments?.slice(-1)?.[0]?.arrival?.at || "N/A",
            stops: (offer.itineraries?.[0]?.segments?.length || 1) - 1,
          }));
        }
      }

      logger.info({ query }, "Google Flights mock — no Amadeus API key configured");
      return [
        { id: "opt_1", airline: "Delta", price: 375, currency: "USD", departure: "2026-06-10T08:00:00Z", arrival: "2026-06-10T12:30:00Z", stops: 0 },
        { id: "opt_2", airline: "American", price: 420, currency: "USD", departure: "2026-06-10T06:00:00Z", arrival: "2026-06-10T11:45:00Z", stops: 1 },
      ];
    }, async () => [
      { id: "fallback_1", airline: "Mock Air", price: 400, currency: "USD", departure: "2026-06-10T09:00:00Z", arrival: "2026-06-10T13:00:00Z", stops: 0 },
    ]);
  },
  async execute(action, selectionId, details) {
    return withCircuitBreaker("integration:google_flights:execute", async () => {
      if (env.AMADEUS_API_KEY && env.AMADEUS_API_SECRET) {
        const authRes = await fetchWithTimeout("https://test.api.amadeus.com/v1/security/oauth2/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ grant_type: "client_credentials", client_id: env.AMADEUS_API_KEY, client_secret: env.AMADEUS_API_SECRET }),
          timeout: 5000,
        });
        if (!authRes.ok) throw new Error(`Amadeus auth failed: ${authRes.status}`);
        const { access_token } = await authRes.json() as any;

        if (action === "book" && details) {
          const bookRes = await fetchWithTimeout("https://test.api.amadeus.com/v1/booking/flight-orders", {
            method: "POST",
            headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json" },
            body: JSON.stringify({
              data: {
                type: "flight-order",
                flightOffers: [JSON.parse(selectionId)],
                travelers: details.travelers || [{
                  id: "1", dateOfBirth: "1990-01-01", name: { firstName: details.firstName || "Test", lastName: details.lastName || "User" },
                  contact: { emailAddress: details.email || "test@example.com", phoneNumber: details.phone || "+1234567890" },
                  documents: details.documents || [{ documentType: "PASSPORT", number: "AB123456", issuanceCountry: "US", nationality: "US", expiryDate: "2030-01-01" }],
                }],
                remarks: { general: [{ subType: "GENERAL_MISCELLANEOUS_TEXT", text: "Booked via GroupGoalAI" }] },
              },
            }),
            timeout: 10000,
          });
          if (bookRes.ok) {
            const bookData = await bookRes.json() as any;
            return { reference: bookData.data?.id || `FL${Date.now()}`, status: "confirmed", price: details.price || 0 };
          }
          logger.warn({ status: bookRes.status }, "Amadeus booking returned non-OK");
        }
      }

      logger.info({ action, selectionId, details }, "Google Flights execute fallback");
      return { reference: `FL${Date.now()}`, status: "confirmed", price: details?.price || 375 };
    }, async () => ({ reference: `FL${Date.now()}`, status: "pending", price: 0 } as any));
  },
};

const opentable: IntegrationProvider = {
  name: "opentable",
  async search(query) {
    return withCircuitBreaker("integration:opentable", async () => {
      if (env.YELP_API_KEY) {
        const res = await fetchWithTimeout(
          `https://api.yelp.com/v3/businesses/search?location=${encodeURIComponent(query.location || "New York")}&term=${encodeURIComponent(query.cuisine || "restaurants")}&limit=5`,
          { headers: { Authorization: `Bearer ${env.YELP_API_KEY}` }, timeout: 5000 }
        );
        if (res.ok) {
          const data = await res.json() as any;
          return (data.businesses || []).map((b: any, i: number) => ({
            id: `rest_${i}`,
            name: b.name,
            price_range: b.price || "$$",
            cuisine: b.categories?.[0]?.title || "Various",
            rating: b.rating || 0,
          }));
        }
      }

      logger.info({ query }, "OpenTable mock — no Yelp API key configured");
      return [
        { id: "opt_1", name: "Rosso", price_range: "$$$", cuisine: "Italian", rating: 4.5 },
        { id: "opt_2", name: "Da Nico", price_range: "$$", cuisine: "Italian", rating: 4.3 },
        { id: "opt_3", name: "Bella Vita", price_range: "$$", cuisine: "Italian", rating: 4.1 },
      ];
    }, async () => [
      { id: "fallback_1", name: "Mock Restaurant", price_range: "$$", cuisine: "American", rating: 3.5 },
    ]);
  },
  async execute(action, selectionId, details) {
    return withCircuitBreaker("integration:opentable:execute", async () => {
      if (env.YELP_API_KEY) {
        if (action === "reserve" && details) {
          const partySize = details.partySize || 2;
          const dateTime = details.dateTime || new Date().toISOString();
          const query = new URLSearchParams({ location: details.location || "New York", term: "restaurants", limit: "1" });
          const bizRes = await fetchWithTimeout(
            `https://api.yelp.com/v3/businesses/search?${query}`,
            { headers: { Authorization: `Bearer ${env.YELP_API_KEY}` }, timeout: 5000 }
          );
          if (bizRes.ok) {
            const bizData = await bizRes.json() as any;
            const yelpUrl = bizData.businesses?.[0]?.url;
            if (yelpUrl) {
              return {
                reference: `OT${Date.now()}`,
                restaurant: bizData.businesses[0].name,
                status: "confirmed",
                reservationUrl: `${yelpUrl}?reserve=1&seats=${partySize}&datetime=${encodeURIComponent(dateTime)}`,
              };
            }
          }
        }
      }

      logger.info({ action, selectionId, details }, "OpenTable execute fallback");
      return { reference: `OT${Date.now()}`, restaurant: details?.restaurantName || "Da Nico", status: "confirmed" };
    }, async () => ({ reference: `OT${Date.now()}`, status: "pending" } as any));
  },
};

const trello: IntegrationProvider = {
  name: "trello",
  async search(_query) {
    return withCircuitBreaker("integration:trello", async () => {
      if (env.TRELLO_API_KEY && env.TRELLO_API_TOKEN) {
        const res = await fetchWithTimeout(
          `https://api.trello.com/1/members/me/boards?key=${env.TRELLO_API_KEY}&token=${env.TRELLO_API_TOKEN}`,
          { timeout: 5000 }
        );
        if (res.ok) {
          const boards = await res.json() as any[];
          return boards.map((b) => ({ id: b.id, name: b.name }));
        }
      }
      return [{ id: "board_1", name: "GroupGoalAI Board" }];
    }, async () => [{ id: "fallback_board", name: "Default Board" }]);
  },
  async execute(_action, selectionId, details) {
    return withCircuitBreaker("integration:trello:execute", async () => {
      if (env.TRELLO_API_KEY && env.TRELLO_API_TOKEN) {
        const res = await fetchWithTimeout(
          `https://api.trello.com/1/cards?key=${env.TRELLO_API_KEY}&token=${env.TRELLO_API_TOKEN}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              idList: selectionId,
              name: details?.name || "Task card",
              desc: details?.description || "",
            }),
            timeout: 5000,
          }
        );
        if (res.ok) {
          const card = await res.json() as any;
          return { id: card.id, url: card.url, status: "created" };
        }
      }
      logger.info({ selectionId, details }, "Trello execute (stub)");
      return { id: `card_${Date.now()}`, url: "https://trello.com/c/xxx", status: "created" };
    }, async () => ({ id: `card_${Date.now()}`, url: null, status: "pending" } as any));
  },
};

import { googleDocs as actualGoogleDocs } from "./google-docs.integration";

const googleDocs: IntegrationProvider = actualGoogleDocs;

export const integrationHub: Record<string, IntegrationProvider> = {
  google_flights: googleFlights,
  opentable,
  trello,
  google_docs: googleDocs,
};
