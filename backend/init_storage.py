from api.events import get_media_storage


def init_minio():
    get_media_storage().initialize()


if __name__ == "__main__":
    init_minio()
