const axios = require('axios');

const FB_API = 'https://graph.facebook.com/v18.0';

class FacebookService {
  // Send message to user
  async sendMessage(recipientId, text, pageAccessToken) {
    try {
      await axios.post(`${FB_API}/me/messages`, {
        recipient: { id: recipientId },
        message: { text },
        messaging_type: 'RESPONSE'
      }, {
        params: { access_token: pageAccessToken }
      });
      return true;
    } catch (err) {
      console.error('Facebook send error:', err.response?.data || err.message);
      return false;
    }
  }

  // Get user profile
  async getProfile(userId, pageAccessToken) {
    try {
      const result = await axios.get(`${FB_API}/${userId}`, {
        params: {
          fields: 'name,profile_pic',
          access_token: pageAccessToken
        }
      });
      return result.data;
    } catch (err) {
      console.error('Facebook profile error:', err.response?.data || err.message);
      return { name: 'Unknown', profile_pic: null };
    }
  }

  // Get page info
  async getPageInfo(pageId, pageAccessToken) {
    try {
      const result = await axios.get(`${FB_API}/${pageId}`, {
        params: {
          fields: 'name,id,fan_count',
          access_token: pageAccessToken
        }
      });
      return result.data;
    } catch (err) {
      console.error('Facebook page error:', err.response?.data || err.message);
      return null;
    }
  }

  // Subscribe page to webhook
  async subscribePage(pageId, pageAccessToken) {
    try {
      await axios.post(`${FB_API}/${pageId}/subscribed_apps`, {}, {
        params: {
          access_token: pageAccessToken,
          subscribed_fields: 'messages,messaging_postbacks,messaging_optins,message_deliveries,message_reads'
        }
      });
      return true;
    } catch (err) {
      console.error('Facebook subscribe error:', err.response?.data || err.message);
      return false;
    }
  }

  // Verify webhook signature
  verifySignature(signature, payload, appSecret) {
    const crypto = require('crypto');
    const expectedSig = crypto
      .createHmac('sha256', appSecret)
      .update(payload)
      .digest('hex');
    return signature === `sha256=${expectedSig}`;
  }
}

module.exports = new FacebookService();
