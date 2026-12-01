import { Schema, model } from 'mongoose';

const chainSchema = new Schema({
 name: {
      type: String,
      required: [trgit add .ue, 'נא להזין שם מוצר'],
      trim: true,
    },
    logoUrl: {
      type: String,
      default: ''},
      isActive:{
        type: Boolean,
        default: true
      }

});

const Chain = model('Chain', chainSchema);
export default Chain;