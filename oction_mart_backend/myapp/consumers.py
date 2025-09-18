import json
import logging
from channels.generic.websocket import AsyncWebsocketConsumer
from django.utils import timezone
from django.db import DatabaseError
from asgiref.sync import sync_to_async
from .models import AuctionItem, Bid

logger = logging.getLogger(__name__)

class BiddingConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        """Handle new WebSocket connection"""
        try:
            self.auction_id = self.scope['url_route']['kwargs']['auction_id']
            self.room_group_name = f"auction_{self.auction_id}"

            await self.channel_layer.group_add(
                self.room_group_name,
                self.channel_name
            )
            await self.accept()
            await self.send(text_data=json.dumps({
                "message": f"Connected to auction room {self.auction_id}"
            }))
        except Exception as e:
            logger.error(f"Connection error: {e}")
            await self.close()

    async def disconnect(self, close_code):
        """Handle WebSocket disconnection"""
        logger.info(f"Disconnected from auction {self.auction_id} with code {close_code}")
        await self.channel_layer.group_discard(
            self.room_group_name,
            self.channel_name
        )

    async def receive(self, text_data):
        """Handle incoming bid messages"""
        try:
            data = json.loads(text_data)
            bid_amount = data.get("bid_amount")

            if not bid_amount or not isinstance(bid_amount, (int, float)):
                await self.send_error("Invalid bid amount.")
                return

            auction_item = await self.get_auction_item(self.auction_id)
            if not auction_item:
                await self.send_error("Auction item not found.")
                return

            now = timezone.now()
            if auction_item.is_auction_completed or not (
                auction_item.auction_start <= now <= auction_item.auction_end
            ):
                await self.send_error("Auction is not active.")
                return

            highest_bid = await self.get_highest_bid(self.auction_id)
            if highest_bid and bid_amount <= highest_bid.amount:
                await self.send_error(f"Your bid must be higher than {highest_bid.amount}.")
                return

            try:
                bid = await self.create_bid(auction_item, bid_amount)
            except DatabaseError as db_err:
                logger.error(f"Database error while creating bid: {db_err}")
                await self.send_error("Could not place bid. Try again.")
                return

            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    "type": "broadcast_bid",
                    "bid_amount": str(bid.amount),
                    "buyer": "Anonymous",
                    "timestamp": bid.timestamp.strftime("%Y-%m-%d %H:%M:%S"),
                }
            )

        except json.JSONDecodeError:
            await self.send_error("Invalid message format.")
        except Exception as e:
            logger.error(f"Unexpected error in receive: {e}")
            await self.send_error("Unexpected error occurred.")

    async def broadcast_bid(self, event):
        """Send new bid details to all connected clients"""
        await self.send(text_data=json.dumps(event))

    async def send_error(self, message):
        """Helper to send error messages"""
        await self.send(text_data=json.dumps({"error": message}))

    # -------------------------
    # DB operations (sync -> async)
    # -------------------------
    @sync_to_async
    def get_auction_item(self, auction_id):
        try:
            return AuctionItem.objects.get(id=auction_id)
        except AuctionItem.DoesNotExist:
            return None

    @sync_to_async
    def get_highest_bid(self, auction_id):
        return Bid.objects.filter(item_id=auction_id).order_by("-amount").first()

    @sync_to_async
    def create_bid(self, auction_item, bid_amount):
        return Bid.objects.create(item=auction_item, amount=bid_amount)