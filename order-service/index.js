const mongoose = require("mongoose");
const amqp = require("amqplib");

mongoose.connect("mongodb://mongo:27017/app")
    .then(() => console.log("Order DB connected"));

// const Order = mongoose.model("Order", {
//     userId: String,
//     product: String
// });

const Order = mongoose.model("Order", {
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User"
  },
  product: String
});

async function start() {

    const connection = await amqp.connect("amqp://rabbitmq");
    const channel = await connection.createChannel();

    await channel.assertQueue("user_created");

    console.log("Waiting for user events...");

    channel.consume("user_created", async (msg) => {

        const user = JSON.parse(msg.content.toString());

        console.log("User received:", user);

        const order = await Order.create({
            userId: user._id,
            product: "Welcome Kit"
        });

        console.log("Order created:", order);

        channel.ack(msg);

    });

}

start();