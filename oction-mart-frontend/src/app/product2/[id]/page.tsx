"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { auctionService, AuctionItem, calculateBidLimits } from "@/api/services/auctions";

const IMAGE_SIZE = 470;
const CARD_RADIUS = 18;
const CARD_SHADOW = "0 0 32px 0 #8A2BE233";
const AUCTION_CARD_WIDTH = 600;
const AUCTION_CARD_HEIGHT = 500;

const ProductPage = () => {
  const { id } = useParams();
  const router = useRouter();

  const [item, setItem] = useState<AuctionItem | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<string>("--:--:--");

  // Determine the minimum bid



const { minimumBid, maximumBid } = calculateBidLimits(item);


  

  useEffect(() => {
    if (!id) return;
    const fetchItem = async () => {
      try {
        const fetchedItem = await auctionService.getAuctionItemById(id as string);
        setItem(fetchedItem);
      } catch (err) {
        console.error(err);
        setError("Log In to view item details");
      } finally {
        setLoading(false);
      }
    };
    fetchItem();
  }, [id]);



  const [bidHistory, setBidHistory] = useState<any[]>([]);

useEffect(() => {
  const fetchBids = async () => {
    try {
      const token = localStorage.getItem("authToken") || "";
      if (!token) return;

      const res = await auctionService.getBidHistory(token);
      setBidHistory(res.data);
    } catch (err) {
      console.error("Failed to fetch bid history:", err);
    }
  };

  fetchBids();
}, []);


  const [bidAmount, setBidAmount] = useState("");

const handlePlaceBid = () => {
  if (!item || !bidAmount) return;

  // Get JWT token from localStorage
  const token = localStorage.getItem("authToken");
  if (!token) {
    alert("❌ You must be logged in to place a bid.");
    return;
  }

  // Pass token in query string
  const socket = new WebSocket(
    `ws://localhost:8000/ws/auction/${item.id}/?token=${token}`
  );

  socket.onopen = () => {
    socket.send(
      JSON.stringify({ bid_amount: Number(bidAmount) })
    );
    setBidAmount("");
  };

  socket.onmessage = (event) => {
    const data = JSON.parse(event.data);
    if (data.error) {
      alert(`❌ ${data.error}`);
    } else if (data.bid_amount) {
      alert(`✅ Bid of ₹${data.bid_amount} placed at ${data.timestamp}`);
    }
    socket.close(); // Close after receiving response
  };

  socket.onerror = (err) => {
    console.error("WebSocket error:", err);
    alert("❌ Failed to place bid");
  };
};

  // countdown
  useEffect(() => {
    if (!item?.auction_end) return;
    const interval = setInterval(() => {
      const end = new Date(item.auction_end).getTime();
      const diff = end - Date.now();
      if (diff <= 0) {
        setTimeLeft("Auction Ended");
        clearInterval(interval);
      } else {
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);
        setTimeLeft(`${hours}h ${minutes}m ${seconds}s`);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [item?.auction_end]);

  if (loading) return <p style={{ color: "white" }}>Loading...</p>;
  if (error || !item) return <p style={{ color: "red" }}>{error || "Item not found"}</p>;

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "linear-gradient(135deg, #181a2a 0%, #23243a 100%)",
        fontFamily: "Inter, Arial, sans-serif",
      }}
    >
      <div
        style={{
          maxWidth: "1200px",
          margin: "0 auto",
          padding: "2.5rem 2rem",
          display: "flex",
          flexDirection: "column",
          gap: "2.5rem",
        }}
      >
        {/* Title + Description */}
        <div style={{ textAlign: "center" }}>
          <h1
            style={{
              fontSize: "2.7rem",
              fontWeight: 900,
              color: "#fff",
              marginBottom: "0.3rem",
              fontFamily: "Oswald, Arial, sans-serif",
            }}
          >
            {item.title}
          </h1>
          <p style={{ color: "#e0e0e0", fontSize: "1.1rem" }}>{item.description}</p>
        </div>

        {/* Image + Auction Details */}
        <div style={{ display: "flex", gap: "2.5rem" }}>
          {/* Left: Image */}
          <div style={{ flex: 1, display: "flex", justifyContent: "center" }}>
            <div
              style={{
                width: IMAGE_SIZE,
                height: IMAGE_SIZE,
                borderRadius: CARD_RADIUS,
                boxShadow: CARD_SHADOW,
                overflow: "hidden",
                background: "#e5e7eb",
              }}
            >
              <img
                src={item.image}
                alt={item.title}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            </div>
          </div>

          {/* Right: Auction Info + Bid + History */}
          <div style={{ flex: 1 }}>
            <div
              style={{
                width: AUCTION_CARD_WIDTH,
                minHeight: AUCTION_CARD_HEIGHT,
                background: "#7A8D7E",
                borderRadius: CARD_RADIUS,
                boxShadow: CARD_SHADOW,
                padding: "1.5rem",
                color: "#23243a",
                display: "flex",
                flexDirection: "column",
                gap: "1rem",
              }}
            >
              <h2 style={{ fontSize: "1.3rem", fontWeight: 700 }}>Auction Details</h2>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <div style={{ color: "#FFD700", fontWeight: 700 }}>
                  Start Price: {item.start_price}
                </div>
                <div style={{ color: "#FF6B6B", fontWeight: 700 }}>
                  Time Remaining: {timeLeft}
                </div>
              </div>

              {/* Place Bid */}
              <div style={{ display: "flex", gap: "0.5rem" }}>
  <input
    type="number"
    value={bidAmount}
    onChange={(e) => setBidAmount(e.target.value)}
    placeholder="Enter your bid"
    style={{
      flex: 1,
      padding: "0.7rem 1rem",
      borderRadius: "0.5rem",
      border: "1px solid #ccc",
      fontSize: "1rem",
    }}
  />
  <button
    onClick={handlePlaceBid}
    style={{
      background: "#23243a",
      color: "white",
      fontWeight: 700,
      fontSize: "1rem",
      padding: "0.7rem 1.2rem",
      borderRadius: "0.5rem",
      cursor: "pointer",
    }}
  >
    Place Bid
  </button>
</div>


              {/* Auto-bid */}
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <input type="checkbox" id="autobid" />
                <label htmlFor="autobid">Enable Auto-Bid</label>
              </div>
              
              <div style={{ color: '#23243a', fontSize: '0.97rem', marginBottom: '0.7rem' }}>
                <span>Minimum Next Bid: <b>${minimumBid}</b></span> &nbsp; | &nbsp;
      <span>Maximum Bid: <b>${maximumBid}</b></span>

              </div>

              {/* Bid History */}
              <div>
                <h4 style={{ fontWeight: 700 }}>Bid History</h4>
                <div
                  style={{
                    background: "#2a3a2a",
                    borderRadius: "0.5rem",
                    maxHeight: "110px",
                    overflowY: "auto",
                    border: "1px solid #333",
                    padding: "0.5rem 1rem",
                    color: "#d1d5db",
                  }}
                >
                  <p>No bids yet</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        
  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '2rem', alignItems: 'flex-start' }}>
    
    {/* Full Description Section */}
    <div style={{ flex: 1 }}>
      <h3 style={{ color: "#8A2BE2" }}>Description:</h3>
      <p style={{ color: "#d1d5db", fontSize: "1.05rem" }}>{item.description}</p>
    </div>

    {/* Seller & Auctioneer Section */}
    <div
      style={{
        width: "50%",
        background: "#453863",
        padding: "1.5rem",
        borderRadius: CARD_RADIUS,
        boxShadow: CARD_SHADOW,
        color: "#f3f4f6",
      }}
    >
      <h2 style={{ fontSize: "1.4rem", fontWeight: 800, marginBottom: "1rem" }}>
        Seller & Auctioneer Information
      </h2>

      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap" }}>
        {/* Seller */}
        <div style={{ flex: "1", minWidth: "250px" }}>
          <h3 style={{ fontWeight: 700, marginBottom: "0.5rem" }}>Seller Details</h3>
          <p><strong>Name:</strong> {item.seller || "Unknown"}</p>
          <p><strong>Email:</strong> {item.seller?.email || "Not available"}</p>
          <button
            style={{
              marginTop: "0.5rem",
              background: "#8A2BE2",
              color: "#fff",
              padding: "0.5rem 1rem",
              borderRadius: "0.4rem",
              cursor: "pointer",
            }}
            onClick={() => router.push(`/chat?sellerId=${item.seller?.id}`)}
          >
            💬 Chat with Seller
          </button>
        </div>

        {/* Auctioneer */}
        <div style={{ flex: "1", minWidth: "250px" }}>
          <h3 style={{ fontWeight: 700, marginBottom: "0.5rem" }}>Assigned Auctioneer</h3>
          <p><strong>Name:</strong> {item.assigned_auctioneer || "Not assigned"}</p>
          <p><strong>Email:</strong> {item.assigned_auctioneer?.email || "Not available"}</p>
        </div>
      </div>
    </div>
  </div>
  </div>
</main>
  );
};

export default ProductPage;
