const express = require("express");
const mongoose = require("mongoose");
const redis = require("redis");
const amqp = require("amqplib");

const app = express();
app.use(express.json());

mongoose.connect("mongodb://mongo:27017/app")
  .then(() => console.log("User DB connected"));

const User = mongoose.model("User", {
  name: String,
  email: String
});

const redisClient = redis.createClient({ url: "redis://redis:6379" });
redisClient.connect();

let channel;

async function connectRabbit() {
  const connection = await amqp.connect("amqp://rabbitmq");
  channel = await connection.createChannel();
  await channel.assertQueue("user_created");
}

connectRabbit();

app.post("/user", async (req, res) => {

  const user = await User.create(req.body);

  channel.sendToQueue(
    "user_created",
    Buffer.from(JSON.stringify(user))
  );

  res.json(user);
});

app.get("/user/:id", async (req, res) => {

  const cached = await redisClient.get(req.params.id);

  if (cached) {
    return res.json(JSON.parse(cached));
  }

  const user = await User.aggregate([
    {
      $match: {
        _id: new mongoose.Types.ObjectId(req.params.id)
      }
    },
    {
      $lookup: {
        from: "orders",
        localField: "_id",
        foreignField: "userId",
        as: "orders"
      }
    }
  ]);

  await redisClient.set(req.params.id, JSON.stringify(user[0]));

  res.json(user[0]);

});

app.get("/users", async (req, res) => {

  const users = await User.aggregate([
    {
      $lookup: {
        from: "orders",
        localField: "_id",
        foreignField: "userId",
        as: "orders"
      }
    }
  ]);

  console.log("DB Users:", users);

  res.json(users);
});

app.listen(3001, () => console.log("User Service running"));