from rest_framework import serializers
from .models import Opr, Poc, ExchangeRate, Agent
from Vessels.models import Vessel, User

class OprSerializer(serializers.ModelSerializer):
    class Meta:
        model = Opr
        fields = ['id', 'name', 'active']

class PocSerializer(serializers.ModelSerializer):
    class Meta:
        model = Poc
        fields = ['id', 'name', 'active']

class ExchangeRateSerializer(serializers.ModelSerializer):
    class Meta:
        model = ExchangeRate
        fields = ['id', 'month', 'rate']

class AgentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Agent
        fields = ['id', 'name']

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'name', 'email', 'role']

class VesselSerializer(serializers.ModelSerializer):
    entered_by = UserSerializer(read_only=True)
    sailed_by  = UserSerializer(read_only=True)

    entered_by_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(), source='entered_by', write_only=True, required=False, allow_null=True
    )
    sailed_by_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(), source='sailed_by', write_only=True, required=False, allow_null=True
    )

    class Meta:
        model = Vessel
        fields = [
            'id', 'vessel_name', 'date', 'port', 'opr', 'poc',
            'entered_by', 'entered_by_id',
            'sailed_by',  'sailed_by_id',
        ]