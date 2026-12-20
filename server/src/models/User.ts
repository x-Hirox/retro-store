import mongoose, { Document, Schema } from "mongoose";

export type AuthProvider = "local" | "google";

export interface IUser extends Document {
  name?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  address?: string;
  city?: string;
  email: string;
  password: string;
  role: "customer" | "admin";
  authProvider: AuthProvider;
  isVerified: boolean;
  /** Product ObjectIds the shopper favorited (wishlist). */
  favorites: mongoose.Types.ObjectId[];
  store_credit_balance: number;
  verificationToken?: string | null;
  verificationCode?: string | null;
  verificationExpires?: Date | null;
  resetPasswordToken?: string | null;
  resetPasswordExpires?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      trim: true,
    },
    firstName: { type: String, trim: true, default: "" },
    lastName: { type: String, trim: true, default: "" },
    phone: { type: String, trim: true, default: "" },
    address: { type: String, trim: true, default: "" },
    city: { type: String, trim: true, default: "" },
    email: {
      type: String,
      required: [true, "მეილი აუცილებელია"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, "პაროლი აუცილებელია"],
      minlength: 6,
    },
    role: {
      type: String,
      enum: ["customer", "admin"],
      default: "customer",
    },
    authProvider: {
      type: String,
      enum: ["local", "google"],
      default: "local",
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    favorites: [
      {
        type: Schema.Types.ObjectId,
        ref: "Product",
      },
    ],
    store_credit_balance: { type: Number, default: 0, min: 0 },
    verificationToken: { type: String, default: null },
    verificationCode: { type: String, default: null },
    verificationExpires: { type: Date, default: null },
    resetPasswordToken: { type: String, default: null },
    resetPasswordExpires: { type: Date, default: null },
  },
  {
    timestamps: true,
  },
);

const User = mongoose.model<IUser>("User", userSchema);

export default User;
